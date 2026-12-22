import { Router } from "express";
import archiver from "archiver";
import XLSX from "xlsx";
import { z } from "zod";
import { authenticate } from "../../middleware/auth.js";
import { requireWorkspace } from "../../middleware/workspace.js";
import { requireMinimumRole } from "../../middleware/authorization.js";
import { supabaseAdmin } from "../../config/supabase.js";
import { calculateLeadIntelligence, calculateSalesSummary, groupSalesRows, type SalesRow } from "../performance/sales-intelligence.js";

export const reportsRouter = Router();
reportsRouter.use(authenticate, requireWorkspace, requireMinimumRole("manager"));
const packageTypes = ["agm-executive", "complete-business", "financial", "project", "employee", "lead-pipeline", "meeting-preparation", "sales-manager"] as const;
const reportTypes = ["executive", "monthly-sales", "quarterly-sales", "project-performance", "employee-performance", "bookings", "collections", "outstanding", "leads", "meetings", "accountability"] as const;
const querySchema = z.object({ from: z.string().optional(), to: z.string().optional(), project: z.string().optional(), employee: z.string().optional(), source: z.string().optional() });

async function loadRows(workspaceId: string) {
  let { data, error } = await supabaseAdmin.from("sales_import_rows").select("mapped_data,source_row,import_id,created_at").eq("workspace_id", workspaceId).in("quality_status", ["valid", "warning"]).order("created_at", { ascending: true }).limit(50000);
  const message = String(error?.message ?? "").toLowerCase();
  if (error && (error.code === "42703" || String(error.code ?? "").startsWith("PGRST") || message.includes("quality_status"))) {
    const legacy = await supabaseAdmin.from("sales_import_rows").select("mapped_data,source_row,import_id,created_at").eq("workspace_id", workspaceId).order("created_at", { ascending: true }).limit(50000);
    data = legacy.data; error = legacy.error;
  }
  if (error) throw Object.assign(new Error("Imported sales data is unavailable. Apply migrations 019_sales_intelligence_imports.sql through 022_flexible_intelligence_datasets.sql."), { status: 503, code: "REPORT_DATA_UNAVAILABLE" });
  return (data ?? []).map(item => ({ ...(item.mapped_data as SalesRow), _source_row: item.source_row, _import_id: item.import_id, _created_at: item.created_at }));
}

async function loadMeetingRows(workspaceId: string, type: "meetings" | "accountability") {
  const table = type === "meetings" ? "sales_meetings" : "sales_meeting_actions";
  const { data, error } = await supabaseAdmin.from(table).select("*").eq("workspace_id", workspaceId).order("created_at", { ascending: true }).limit(10000);
  if (error) throw Object.assign(new Error("Meeting data is unavailable."), { status: 503, code: "MEETING_REPORT_UNAVAILABLE" });
  return (data ?? []) as SalesRow[];
}

function filteredRows(rows: SalesRow[], query: z.infer<typeof querySchema>) {
  const from = query.from ? Date.parse(query.from) : null; const to = query.to ? Date.parse(query.to) : null;
  return rows.filter(row => {
    if (query.project && String(row.project_name ?? "") !== query.project) return false;
    if (query.employee && String(row.employee_name ?? "") !== query.employee) return false;
    if (query.source && String(row.lead_source ?? "") !== query.source) return false;
    const date = Date.parse(String(row.booking_date ?? row.enquiry_date ?? ""));
    return (from === null || (Number.isFinite(date) && date >= from)) && (to === null || (Number.isFinite(date) && date <= to));
  });
}

function csv(rows: SalesRow[]) {
  if (!rows.length) return "";
  const keys = Array.from(new Set(rows.flatMap(row => Object.keys(row))));
  const escape = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;
  return [keys.map(escape).join(","), ...rows.map(row => keys.map(key => escape(row[key])).join(","))].join("\n");
}

function metricRows(rows: SalesRow[]) {
  const mapping = Object.fromEntries(["enquiry_count", "site_visit_count", "booking_count", "booking_value", "collected_revenue"].map(field => [field, field]));
  const summary = calculateSalesSummary(rows, mapping);
  return [{ metric: "Source rows", value: summary.rows }, { metric: "Enquiries", value: summary.enquiries }, { metric: "Bookings", value: summary.bookings }, { metric: "Booking value", value: summary.bookingValue }, { metric: "Collected revenue", value: summary.collectedRevenue }, { metric: "Outstanding value", value: summary.outstandingValue }, { metric: "Conversion rate", value: summary.conversionRate ?? "Unavailable" }];
}

function reportRows(type: typeof reportTypes[number], rows: SalesRow[]) {
  const mapping = Object.fromEntries(["enquiry_count", "site_visit_count", "booking_count", "booking_value", "collected_revenue"].map(field => [field, field]));
  if (type === "executive") return metricRows(rows);
  if (type === "project-performance") return groupSalesRows(rows, "project_name");
  if (type === "employee-performance") return groupSalesRows(rows, "employee_name");
  if (type === "leads") return groupSalesRows(rows, "lead_source");
  if (type === "collections") return rows.map(row => ({ booking_date: row.booking_date ?? "", project_name: row.project_name ?? "", employee_name: row.employee_name ?? "", collected_revenue: row.collected_revenue ?? "" }));
  if (type === "outstanding") return rows.map(row => ({ booking_date: row.booking_date ?? "", project_name: row.project_name ?? "", booking_value: row.booking_value ?? "", collected_revenue: row.collected_revenue ?? "", outstanding_value: Math.max(Number(String(row.booking_value ?? "").replace(/[,₹$ ]/g, "")) - Number(String(row.collected_revenue ?? "").replace(/[,₹$ ]/g, "")), 0) }));
  if (type === "bookings") return rows.filter(row => Number(String(row.booking_count ?? "").replace(/[, ]/g, "")) > 0);
  return rows;
}

function addPackageFiles(archive: ReturnType<typeof archiver>, packageType: typeof packageTypes[number], rows: SalesRow[]) {
  const mapping = Object.fromEntries(["enquiry_count", "site_visit_count", "booking_count", "booking_value", "collected_revenue"].map(field => [field, field]));
  const summary = calculateSalesSummary(rows, mapping); const projects = groupSalesRows(rows, "project_name"); const employees = groupSalesRows(rows, "employee_name");
  const title = packageType.replace(/-/g, " ").replace(/\b\w/g, char => char.toUpperCase());
  const context = `# Nova Business Context\n\nPackage: ${title}\nGenerated: ${new Date().toISOString()}\nThis package contains only verified imported rows from Nova.\n`;
  const prompt = `You are analysing a Nova real-estate sales intelligence package for management. Read every provided file, then read KPI_DICTIONARY.md and DATA_QUALITY_REPORT.md. Verify calculations before interpreting them. Separate measured facts from hypotheses, call out missing information, compare projects and employees fairly, analyse collections and outstanding value, identify risks and opportunities, and finish with prioritised management discussion points and an action plan. Never invent values.\n`;
  archive.append("Start with this package. Review the methodology and data-quality caveats before making decisions.\n", { name: "README_FIRST.txt" });
  archive.append(context, { name: "BUSINESS_CONTEXT.md" });
  archive.append(`# Executive Summary\n\n- Booking value: ${summary.bookingValue}\n- Collected revenue: ${summary.collectedRevenue}\n- Outstanding value: ${summary.outstandingValue}\n- Bookings: ${summary.bookings}\n- Conversion rate: ${summary.conversionRate === null ? "Unavailable" : `${(summary.conversionRate * 100).toFixed(1)}%`}\n- Source rows: ${summary.rows}\n`, { name: "EXECUTIVE_SUMMARY.md" });
  archive.append("Metric,Definition,Source\nBooking value,Sum of mapped booking_value fields,sales_import_rows.mapped_data\nCollected revenue,Sum of mapped collected_revenue fields,sales_import_rows.mapped_data\nOutstanding value,Booking value less collected revenue with a zero floor,deterministic Nova calculation\nConversion rate,Bookings divided by enquiries when enquiries are available,deterministic Nova calculation\n", { name: "KPI_DICTIONARY.md" });
  archive.append("Nova calculations use imported mapped rows. Negative and invalid financial values are flagged during preview. Booking value is not collected revenue. Inventory is not inferred from sales rows. Reporting period depends on mapped source dates; upload time is not treated as business period.\n", { name: "REPORTING_METHODOLOGY.md" });
  archive.append(`Rows included: ${rows.length}\nData quality is limited to the fields supplied by the source reports. Missing dates, projects, employees or financial fields must be reviewed before operational decisions.\n`, { name: "DATA_QUALITY_REPORT.md" });
  archive.append(prompt, { name: "CHATGPT_ANALYSIS_PROMPT.md" });
  archive.append(csv(metricRows(rows)), { name: "EXECUTIVE_METRICS.csv" });
  const lead = calculateLeadIntelligence(rows);
  if (projects.length && rows.some(row => row.project_name)) archive.append(csv(projects), { name: "PROJECT_PERFORMANCE.csv" });
  if (employees.length && rows.some(row => row.employee_name || row.caller_name)) archive.append(csv(employees), { name: "EMPLOYEE_PERFORMANCE.csv" });
  if (rows.length && rows.some(row => row.booking_value || row.booking_count || row.booking_date)) archive.append(csv(reportRows("bookings", rows)), { name: "BOOKING_ANALYSIS.csv" });
  if (rows.length && rows.some(row => row.collected_revenue || row.payment_status)) archive.append(csv(reportRows("collections", rows)), { name: "COLLECTION_ANALYSIS.csv" });
  if (lead.totalLeads > 0) { archive.append(csv(lead.byEmployee as SalesRow[]), { name: "EMPLOYEE_LEAD_PERFORMANCE.csv" }); archive.append(csv(lead.bySource as SalesRow[]), { name: "LEAD_PIPELINE.csv" }); }
  if (rows.length) archive.append(csv(rows), { name: "SOURCE_DATA.csv" });
  const workbook = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows), "Source Data"); const workbookBuffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }); archive.append(workbookBuffer, { name: "SOURCE_DATA.xlsx" });
}

reportsRouter.get("/export/:packageType", async (req, res) => {
  const packageType = packageTypes.find(item => item === req.params.packageType); if (!packageType) return res.status(404).json({ ok: false, error: { code: "UNKNOWN_PACKAGE", message: "Choose a supported intelligence package." } });
  try { const query = querySchema.parse(req.query); const rows = filteredRows(await loadRows(req.auth!.workspace!.workspaceId), query); if (!rows.length) return res.status(422).json({ ok: false, error: { code: "NO_VERIFIED_DATA", message: "Import a verified report before generating an intelligence package." } }); const archive = archiver("zip", { zlib: { level: 9 } }); res.attachment(`nova-${packageType}-intelligence.zip`); archive.on("error", error => { if (!res.headersSent) res.status(500).json({ ok: false, error: { code: "EXPORT_FAILED", message: error.message } }); }); archive.pipe(res); addPackageFiles(archive, packageType, rows); await archive.finalize(); } catch (error) { if (!res.headersSent) return res.status((error as { status?: number }).status ?? 400).json({ ok: false, error: { code: "EXPORT_FAILED", message: error instanceof Error ? error.message : "Export failed." } }); }
});

// Keep static template routes before /:reportType. Express evaluates routes in
// declaration order, so placing these after the report route makes
// /reports/templates/list look like an unknown report.
reportsRouter.get("/templates/list", async (req, res) => { const { data, error } = await supabaseAdmin.from("sales_import_templates").select("id,name,mapping,created_at").eq("workspace_id", req.auth!.workspace!.workspaceId).order("created_at", { ascending: false }); if (error) return res.status(503).json({ ok: false, error: { code: "TEMPLATES_UNAVAILABLE", message: "Mapping templates are unavailable." } }); return res.json({ ok: true, data: data ?? [] }); });
reportsRouter.post("/templates", async (req, res) => { const body = z.object({ name: z.string().trim().min(2).max(100), mapping: z.record(z.string().max(200), z.string().max(80)) }).safeParse(req.body); if (!body.success) return res.status(400).json({ ok: false, error: { code: "INVALID_TEMPLATE", message: "Template name and mapping are required." } }); const { data, error } = await supabaseAdmin.from("sales_import_templates").upsert({ workspace_id: req.auth!.workspace!.workspaceId, name: body.data.name, mapping: body.data.mapping, created_by: req.auth!.workspace!.employeeId }, { onConflict: "workspace_id,name" }).select("id,name,mapping,created_at").single(); if (error) return res.status(503).json({ ok: false, error: { code: "TEMPLATE_SAVE_FAILED", message: "Mapping template could not be saved." } }); return res.status(201).json({ ok: true, data }); });

reportsRouter.get("/:reportType", async (req, res) => {
  const reportType = reportTypes.find(item => item === req.params.reportType); if (!reportType) return res.status(404).json({ ok: false, error: { code: "UNKNOWN_REPORT", message: "Choose a supported report." } });
  try { const query = querySchema.parse(req.query); const sourceRows = reportType === "meetings" || reportType === "accountability" ? await loadMeetingRows(req.auth!.workspace!.workspaceId, reportType) : await loadRows(req.auth!.workspace!.workspaceId); const rows = reportType === "meetings" || reportType === "accountability" ? sourceRows : reportRows(reportType, filteredRows(sourceRows, query)); const format = req.query.format === "xlsx" ? "xlsx" : "csv"; if (format === "xlsx") { const workbook = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows), "Report"); res.type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet").attachment(`nova-${reportType}.xlsx`).send(XLSX.write(workbook, { type: "buffer", bookType: "xlsx" })); } else res.type("text/csv").attachment(`nova-${reportType}.csv`).send(csv(rows)); } catch (error) { return res.status((error as { status?: number }).status ?? 400).json({ ok: false, error: { code: "REPORT_FAILED", message: error instanceof Error ? error.message : "Report failed." } }); }
});
