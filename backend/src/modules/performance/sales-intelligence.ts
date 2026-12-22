export type SalesRow = Record<string, unknown>;
import XLSX from "xlsx";

const fields: Record<string, string[]> = {
  serial_number: ["s no", "s.no", "serial", "serial number", "sl no"],
  customer_name: ["customer", "customer name", "buyer", "client"],
  phone: ["phone", "mobile", "telephone", "contact number"],
  email: ["email", "e mail", "mail id"],
  lead_id: ["lead id", "lead identifier", "enquiry id", "prospect id"],
  employee_name: ["employee", "sales executive", "salesperson", "agent"],
  caller_name: ["caller", "caller name", "lead handler", "telecaller"],
  agm_name: ["agm", "agm name", "assistant general manager"],
  sales_manager_name: ["sm", "sales manager", "manager name"],
  project_name: ["project", "property", "site"],
  lead_source: ["lead source", "source", "channel"],
  lead_sub_source: ["sub source", "sub-source", "subsource", "lead sub source"],
  vehicle: ["vehicle", "vehicle information", "transport"],
  enquiry_date: ["enquiry date", "lead date", "inquiry date", "lead creation date"],
  follow_up_date: ["follow up date", "follow-up date", "next follow up"],
  site_visit_date: ["sv date", "site visit date", "visit date", "site-visit date"],
  booking_date: ["booking date", "sale date"],
  booking_status: ["booking status", "sale status", "booking outcome"],
  lead_status: ["lead status", "status", "current status", "lead stage"],
  feedback: ["feedback", "customer feedback", "remarks", "comment"],
  agm_feedback: ["agm feedback", "agm feed back", "agm remarks"],
  enquiry_count: ["enquiry", "enquiries", "lead", "leads"],
  follow_up_count: ["follow up", "follow-up", "followup"],
  site_visit_count: ["site visit", "visits", "visit count"],
  booking_count: ["booking", "bookings"],
  booking_value: ["booking amount", "booking value", "sales value"],
  collected_revenue: ["revenue collected", "collected revenue", "amount collected"],
  payment_status: ["payment status", "collection status"]
};

const normalize = (value: unknown) => String(value ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function parseFlexibleNumber(value: unknown): number {
  const raw = String(value ?? "").trim();
  if (!raw) return NaN;
  const negative = /^\(.*\)$/.test(raw) || /^-/.test(raw);
  const numeric = raw.replace(/[₹$€£,\s]/g, "").replace(/[()]/g, "");
  const parsed = Number(numeric);
  return Number.isFinite(parsed) ? (negative ? -Math.abs(parsed) : parsed) : NaN;
}

export function parseFlexibleDate(value: unknown): number {
  const raw = String(value ?? "").trim();
  if (!raw) return NaN;
  const direct = Date.parse(raw);
  if (Number.isFinite(direct)) return direct;
  const match = raw.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{2,4})$/);
  if (!match) return NaN;
  const [, first, second, yearValue] = match;
  const year = Number(yearValue) < 100 ? 2000 + Number(yearValue) : Number(yearValue);
  const day = Number(first) > 12 ? Number(first) : Number(second);
  const month = Number(first) > 12 ? Number(second) : Number(first);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date.getTime() : NaN;
}

export function suggestSalesColumnMappings(headers: string[]) {
  return headers.map((header) => {
    const candidate = normalize(header);
    const matches = Object.entries(fields).flatMap(([field, aliases]) => {
      const confidence = aliases.some(alias => candidate === alias) ? 1 : aliases.some(alias => candidate.includes(alias)) ? 0.75 : 0;
      return confidence ? [{ field, confidence }] : [];
    }).sort((left, right) => right.confidence - left.confidence);
    return { header, suggestion: matches[0]?.field ?? null, confidence: matches[0]?.confidence ?? 0, ambiguous: matches.length > 1 && matches[0]?.confidence === matches[1]?.confidence };
  });
}

export type DatasetClassification = { type: string; confidence: number; reasons: string[] };

export function classifyDataset(headers: string[]): DatasetClassification[] {
  const names = headers.map(normalize);
  const has = (...terms: string[]) => terms.some(term => names.some(name => name.includes(normalize(term))));
  const candidates: DatasetClassification[] = [];
  if (has("received", "amount collected", "collected revenue", "payment status")) candidates.push({ type: "collection_report", confidence: 0.9, reasons: ["Contains collected-payment or payment-status fields."] });
  if (has("lead id", "lead date", "caller name", "lead source", "sub source", "sv date")) candidates.push({ type: "lead_report", confidence: 0.95, reasons: ["Contains lead ownership, source or site-visit fields."] });
  if (has("booking amount", "booking value", "booking date")) candidates.push({ type: "booking_report", confidence: 0.85, reasons: ["Contains booking value or booking date fields."] });
  if (has("employee", "salesperson", "caller name", "agm name", "sm")) candidates.push({ type: "employee_performance_report", confidence: 0.7, reasons: ["Contains employee or lead-handler ownership fields."] });
  if (has("project", "property", "site")) candidates.push({ type: "project_report", confidence: 0.6, reasons: ["Contains a project or property dimension."] });
  if (!candidates.length) candidates.push({ type: "custom_business_report", confidence: 0.35, reasons: ["No single report type was clear from the column names."] });
  return candidates.sort((left, right) => right.confidence - left.confidence);
}

export function calculateSalesSummary(rows: SalesRow[], mapping: Record<string, string>) {
  const sum = (field: string) => rows.reduce((total, row) => {
    const header = Object.keys(mapping).find(key => mapping[key] === field);
    const value = header ? parseFlexibleNumber(row[header]) : NaN;
    return total + (Number.isFinite(value) && value >= 0 ? value : 0);
  }, 0);
  const enquiries = sum("enquiry_count");
  const visits = sum("site_visit_count");
  const bookings = sum("booking_count");
  const bookingValue = sum("booking_value");
  const collectedRevenue = sum("collected_revenue");
  return {
    rows: rows.length,
    enquiries,
    visits,
    bookings,
    bookingValue,
    collectedRevenue,
    outstandingValue: Math.max(bookingValue - collectedRevenue, 0),
    conversionRate: enquiries ? bookings / enquiries : null,
    enquiryToVisitRate: enquiries ? visits / enquiries : null,
    visitToBookingRate: visits ? bookings / visits : null
  };
}

export function inspectSalesRows(rows: SalesRow[], mapping: Record<string, string>) {
  const summary = calculateSalesSummary(rows, mapping);
  const headers = Object.keys(rows[0] ?? {});
  const duplicates = new Set<string>();
  const seen = new Set<string>();
  rows.forEach(row => {
    const key = JSON.stringify(headers.map(header => row[header] ?? null));
    if (seen.has(key)) duplicates.add(key);
    seen.add(key);
  });
  const missing = Object.fromEntries(Object.entries(mapping).map(([header, field]) => [field, rows.filter(row => row[header] == null || String(row[header]).trim() === "").length]));
  const issues = rows.flatMap((row, index) => {
    const rowIssues: Array<{ row: number; severity: "warning" | "invalid"; field: string; message: string }> = [];
    for (const [header, field] of Object.entries(mapping)) {
      const raw = String(row[header] ?? "").trim();
      if (!raw) continue;
      if (["booking_value", "collected_revenue", "booking_count", "enquiry_count", "site_visit_count"].includes(field)) {
        const value = parseFlexibleNumber(raw);
        if (!Number.isFinite(value)) rowIssues.push({ row: index + 2, severity: "invalid", field, message: "Expected a numeric value." });
        else if (value < 0) rowIssues.push({ row: index + 2, severity: "invalid", field, message: "Negative values require review." });
      }
      if (field.endsWith("_date") && Number.isNaN(parseFlexibleDate(raw))) rowIssues.push({ row: index + 2, severity: "invalid", field, message: "Expected a valid date." });
    }
    return rowIssues;
  });
  return { summary, duplicateRows: duplicates.size, missingValues: missing, quality: { validRows: Math.max(rows.length - new Set(issues.filter(issue => issue.severity === "invalid").map(issue => issue.row)).size, 0), warningRows: 0, invalidRows: new Set(issues.filter(issue => issue.severity === "invalid").map(issue => issue.row)).size, issues: issues.slice(0, 500) }, preview: rows.slice(0, 20) };
}

export function parseCsv(text: string, maxRows = 10000): { headers: string[]; rows: SalesRow[] } {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(line => line.trim()).slice(0, maxRows + 1);
  if (lines.length < 2) throw new Error("CSV needs a header and at least one data row.");
  const parseLine = (line: string) => {
    const cells: string[] = [];
    let cell = "", quoted = false;
    for (let index = 0; index < line.length; index += 1) {
      const char = line[index];
      if (char === '"' && line[index + 1] === '"' && quoted) { cell += '"'; index += 1; }
      else if (char === '"') quoted = !quoted;
      else if (char === "," && !quoted) { cells.push(cell); cell = ""; }
      else cell += char;
    }
    cells.push(cell);
    return cells;
  };
  const firstLine = lines[0];
  if (!firstLine) throw new Error("CSV header is missing.");
  const headers = parseLine(firstLine).map(header => header.trim());
  if (headers.length === 0 || headers.some(header => !header)) throw new Error("CSV contains an empty column name.");
  const rows = lines.slice(1).map(line => {
    const values = parseLine(line);
    return Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""]));
  });
  return { headers, rows };
}

export function parseSpreadsheet(buffer: Buffer, filename: string, maxRows = 10000): { sheetName: string; sheetNames: string[]; headers: string[]; rows: SalesRow[] } {
  if (/\.csv$/i.test(filename)) {
    const parsed = parseCsv(buffer.toString("utf8"), maxRows);
    return { sheetName: "CSV", sheetNames: ["CSV"], ...parsed };
  }
  if (!/\.(xlsx|xls)$/i.test(filename)) throw Object.assign(new Error("Supported files are .xlsx, .xls and .csv."), { status: 415, code: "UNSUPPORTED_FILE" });
  const workbook = XLSX.read(buffer, { type: "buffer", cellDates: true, dense: true });
  const sheetRows = workbook.SheetNames.map(sheetName => {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) return { sheetName, headers: [], rows: [] as SalesRow[] };
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: "", raw: false }).filter(row => Array.isArray(row) && row.some(cell => String(cell ?? "").trim())).slice(0, maxRows + 1);
    const headerRow = matrix[0] ?? [];
    const headers = headerRow.map((header, index) => String(header ?? "").trim() || `Column ${index + 1}`);
    const rows = matrix.slice(1).map(row => Object.fromEntries(headers.map((header, index) => [header, String(row[index] ?? "").trim()])));
    return { sheetName, headers, rows: rows.map(row => ({ ...row, source_sheet: sheetName })) as SalesRow[] };
  }).filter(item => item.headers.length > 0 && item.rows.length > 0);
  const firstHeaders = sheetRows[0]?.headers ?? [];
  if (!firstHeaders.length || firstHeaders.every(header => /^Column \d+$/.test(header))) throw Object.assign(new Error("The workbook must contain a header row."), { status: 422, code: "MISSING_HEADERS" });
  const headers = Array.from(new Set(sheetRows.flatMap(item => item.headers)));
  const rows = sheetRows.flatMap(item => item.rows).slice(0, maxRows);
  return { sheetName: sheetRows.map(item => item.sheetName).join(", "), sheetNames: sheetRows.map(item => item.sheetName), headers, rows };
}

export function groupSalesRows(rows: SalesRow[], field: "project_name" | "employee_name" | "lead_source") {
  const groups = new Map<string, SalesRow[]>();
  rows.forEach(row => {
    const key = String(row[field] ?? "Unspecified").trim() || "Unspecified";
    groups.set(key, [...(groups.get(key) ?? []), row]);
  });
  const mapping = Object.fromEntries(["enquiry_count", "site_visit_count", "booking_count", "booking_value", "collected_revenue"].map(value => [value, value]));
  return Array.from(groups, ([name, groupedRows]) => ({ name, ...calculateSalesSummary(groupedRows, mapping) })).sort((left, right) => right.bookings - left.bookings);
}

const convertedStatuses = new Set(["converted", "booked", "booking", "won", "closed won", "sale"]);
const lostStatuses = new Set(["lost", "closed lost", "cancelled", "canceled", "not interested"]);
const openStatuses = new Set(["", "new", "contacted", "interested", "site visit scheduled", "negotiation", "pending", "follow up", "follow-up"]);

function leadCount(rows: SalesRow[]) {
  const hasLeadIdentity = rows.some(row => row.lead_id || row.customer_name);
  return hasLeadIdentity ? rows.length : Math.round(calculateSalesSummary(rows, { enquiry_count: "enquiry_count" }).enquiries);
}

function siteVisitCount(rows: SalesRow[]) {
  const dated = rows.filter(row => Number.isFinite(parseFlexibleDate(row.site_visit_date))).length;
  return dated || Math.round(calculateSalesSummary(rows, { site_visit_count: "site_visit_count" }).visits);
}

export function calculateLeadIntelligence(rows: SalesRow[]) {
  const group = (field: "caller_name" | "employee_name" | "lead_source" | "lead_sub_source" | "project_name") => {
    const groups = new Map<string, SalesRow[]>();
    rows.forEach(row => {
      const key = String(field === "caller_name" ? (row.caller_name || row.employee_name) : row[field] ?? "Unspecified").trim() || "Unspecified";
      groups.set(key, [...(groups.get(key) ?? []), row]);
    });
    return Array.from(groups, ([name, groupedRows]) => {
      const leads = leadCount(groupedRows);
      const visits = siteVisitCount(groupedRows);
      const converted = groupedRows.filter(row => convertedStatuses.has(normalize(row.lead_status || row.booking_status))).length;
      const pending = groupedRows.filter(row => { const status = normalize(row.lead_status || row.booking_status); return openStatuses.has(status) || (!lostStatuses.has(status) && !convertedStatuses.has(status) && !status.includes("completed")); }).length;
      const delays = groupedRows.map(row => {
        const leadDate = parseFlexibleDate(row.enquiry_date);
        const visitDate = parseFlexibleDate(row.site_visit_date);
        return Number.isFinite(leadDate) && Number.isFinite(visitDate) && visitDate >= leadDate ? (visitDate - leadDate) / 86_400_000 : NaN;
      }).filter(Number.isFinite) as number[];
      return { name, leads, siteVisits: visits, visitRate: leads ? visits / leads : null, converted, conversionRate: leads ? converted / leads : null, pending, averageSiteVisitDelayDays: delays.length ? delays.reduce((sum, value) => sum + value, 0) / delays.length : null };
    }).sort((left, right) => right.leads - left.leads);
  };
  const statuses = Array.from(rows.reduce((counts, row) => { const status = String(row.lead_status || row.booking_status || "Unspecified").trim() || "Unspecified"; counts.set(status, (counts.get(status) ?? 0) + 1); return counts; }, new Map<string, number>()), ([status, count]) => ({ status, count })).sort((left, right) => right.count - left.count);
  return {
    totalLeads: leadCount(rows),
    siteVisits: siteVisitCount(rows),
    converted: rows.filter(row => convertedStatuses.has(normalize(row.lead_status || row.booking_status))).length,
    missingOwnership: rows.filter(row => !String(row.caller_name || row.employee_name || "").trim()).length,
    missingFeedback: rows.filter(row => !String(row.feedback || row.agm_feedback || "").trim()).length,
    byEmployee: group("caller_name"),
    bySource: group("lead_source"),
    bySubSource: group("lead_sub_source"),
    byProject: group("project_name"),
    statuses
  };
}

export function filterSalesRows(rows: SalesRow[], filters: { from?: string | undefined; to?: string | undefined; project?: string | undefined; employee?: string | undefined; source?: string | undefined }) {
  const from = filters.from ? Date.parse(filters.from) : null;
  const to = filters.to ? Date.parse(filters.to) : null;
  return rows.filter(row => {
    if (filters.project && String(row.project_name ?? "") !== filters.project) return false;
    if (filters.employee && String(row.employee_name ?? "") !== filters.employee) return false;
    if (filters.source && String(row.lead_source ?? "") !== filters.source) return false;
    if (from === null && to === null) return true;
    const date = parseFlexibleDate(row.booking_date ?? row.enquiry_date);
    return Number.isFinite(date) && (from === null || date >= from) && (to === null || date <= to);
  });
}
