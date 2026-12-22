import { describe, expect, it } from "vitest";
import XLSX from "xlsx";
import { calculateLeadIntelligence, calculateSalesSummary, classifyDataset, filterSalesRows, groupSalesRows, inspectSalesRows, parseCsv, parseFlexibleDate, parseFlexibleNumber, parseSpreadsheet, suggestSalesColumnMappings } from "./sales-intelligence.js";

describe("sales intelligence import engine", () => {
  it("parses quoted CSV and maps business columns", () => {
    const parsed = parseCsv('Sales Executive,Project,"Booking Amount",Collected Revenue\nAsha,"Nova, Phase 1",100000,25000');
    const suggestions = suggestSalesColumnMappings(parsed.headers);
    expect(parsed.rows[0]?.Project).toBe("Nova, Phase 1");
    expect(suggestions.find(item => item.header === "Booking Amount")?.suggestion).toBe("booking_value");
  });

  it("keeps booking value separate from collected revenue", () => {
    const rows = [{ enquiries: "10", visits: "5", bookings: "2", booking: "100000", collected: "25000" }];
    const summary = calculateSalesSummary(rows, { enquiries: "enquiry_count", visits: "site_visit_count", bookings: "booking_count", booking: "booking_value", collected: "collected_revenue" });
    expect(summary.bookingValue).toBe(100000);
    expect(summary.collectedRevenue).toBe(25000);
    expect(summary.visitToBookingRate).toBe(0.4);
  });

  it("reports duplicate rows and missing mapped values", () => {
    const rows = [{ employee: "Asha", booking: "100" }, { employee: "Asha", booking: "100" }];
    const result = inspectSalesRows(rows, { employee: "employee_name", booking: "booking_value" });
    expect(result.duplicateRows).toBe(1);
    expect(result.missingValues.employee_name).toBe(0);
  });

  it("keeps invalid financial and date values out of the valid row set", () => {
    const result = inspectSalesRows(
      [{ employee: "Asha", booking: "-500", bookingDate: "not-a-date" }],
      { employee: "employee_name", booking: "booking_value", bookingDate: "booking_date" },
    );
    expect(result.quality.validRows).toBe(0);
    expect(result.quality.invalidRows).toBe(1);
    expect(result.quality.issues[0]?.severity).toBe("invalid");
    expect(result.quality.issues.length).toBeGreaterThan(0);
  });

  it("groups verified rows without mixing financial measures", () => {
    const result = groupSalesRows([
      { project_name: "Nova", booking_count: "2", booking_value: "100", collected_revenue: "40" },
      { project_name: "Other", booking_count: "1", booking_value: "50", collected_revenue: "20" }
    ], "project_name");
    expect(result[0]?.name).toBe("Nova");
    expect(result[0]?.bookingValue).toBe(100);
    expect(result[0]?.collectedRevenue).toBe(40);
  });

  it("parses the first worksheet from an xlsx workbook", () => {
    const workbook = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet([["Project", "Booking Amount"], ["Nova", "100000"]]);
    XLSX.utils.book_append_sheet(workbook, sheet, "Monthly Sales");
    const parsed = parseSpreadsheet(XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }), "monthly-sales.xlsx");
    expect(parsed.sheetName).toBe("Monthly Sales");
    expect(parsed.rows[0]?.Project).toBe("Nova");
  });

  it("combines workbook sheets and applies reporting filters", () => {
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([["Project", "Booking Date"], ["Nova", "2026-01-01"]]), "Jan");
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([["Project", "Booking Date"], ["Other", "2026-02-01"]]), "Feb");
    const parsed = parseSpreadsheet(XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }), "quarter.xlsx");
    expect(parsed.sheetNames).toEqual(["Jan", "Feb"]);
    const mappedRows = parsed.rows.map(row => ({ project_name: row.Project, booking_date: row["Booking Date"] }));
    expect(filterSalesRows(mappedRows, { from: "2026-02-01", to: "2026-02-28" }).map(row => row.project_name)).toEqual(["Other"]);
  });

  it("recognises flexible lead columns and regional number/date formats", () => {
    const classification = classifyDataset(["Lead ID", "Caller Name", "Source", "Lead Date", "SV Date"]);
    expect(classification[0]?.type).toBe("lead_report");
    expect(parseFlexibleNumber("₹1,23,456")).toBe(123456);
    expect(parseFlexibleNumber("(500)")).toBe(-500);
    expect(Number.isFinite(parseFlexibleDate("31/01/2026"))).toBe(true);
  });

  it("calculates team lead and site-visit intelligence without inventing visits", () => {
    const result = calculateLeadIntelligence([
      { lead_id: "L1", caller_name: "Asha", lead_status: "Site visit completed", enquiry_date: "2026-01-01", site_visit_date: "2026-01-03" },
      { lead_id: "L2", caller_name: "Asha", lead_status: "Pending", enquiry_date: "2026-01-02", site_visit_date: "" },
      { lead_id: "L3", caller_name: "Bala", lead_status: "Converted", enquiry_date: "2026-01-02", site_visit_date: "2026-01-04" }
    ]);
    expect(result.totalLeads).toBe(3);
    expect(result.siteVisits).toBe(2);
    expect(result.byEmployee[0]).toMatchObject({ name: "Asha", leads: 2, siteVisits: 1, pending: 1 });
    expect(result.byEmployee.find(item => item.name === "Bala")?.converted).toBe(1);
  });
});
