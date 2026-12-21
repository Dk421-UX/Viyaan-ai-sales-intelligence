export type SalesRow = Record<string, unknown>;

const fields: Record<string, string[]> = {
  customer_name: ["customer", "customer name", "buyer", "client"],
  phone: ["phone", "mobile", "telephone", "contact number"],
  email: ["email", "e mail", "mail id"],
  employee_name: ["employee", "sales executive", "salesperson", "agent"],
  project_name: ["project", "property", "site"],
  enquiry_date: ["enquiry date", "lead date", "inquiry date"],
  follow_up_date: ["follow up date", "follow-up date", "next follow up"],
  booking_date: ["booking date", "sale date"],
  booking_status: ["booking status", "sale status", "status"],
  enquiry_count: ["enquiry", "enquiries", "lead", "leads"],
  follow_up_count: ["follow up", "follow-up", "followup"],
  site_visit_count: ["site visit", "visits", "visit count"],
  booking_count: ["booking", "bookings"],
  booking_value: ["booking amount", "booking value", "sales value"],
  collected_revenue: ["revenue collected", "collected revenue", "amount collected"],
  payment_status: ["payment status", "collection status"],
  lead_source: ["lead source", "source", "channel"]
};

const normalize = (value: unknown) => String(value ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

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

export function calculateSalesSummary(rows: SalesRow[], mapping: Record<string, string>) {
  const sum = (field: string) => rows.reduce((total, row) => {
    const header = Object.keys(mapping).find(key => mapping[key] === field);
    const value = header ? Number(String(row[header] ?? "").replace(/[,₹$ ]/g, "")) : NaN;
    return total + (Number.isFinite(value) && value >= 0 ? value : 0);
  }, 0);
  const enquiries = sum("enquiry_count");
  const visits = sum("site_visit_count");
  const bookings = sum("booking_count");
  return { rows: rows.length, enquiries, visits, bookings, bookingValue: sum("booking_value"), collectedRevenue: sum("collected_revenue"), enquiryToVisitRate: enquiries ? visits / enquiries : null, visitToBookingRate: visits ? bookings / visits : null };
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
  return { summary, duplicateRows: duplicates.size, missingValues: missing, preview: rows.slice(0, 20) };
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

export function groupSalesRows(rows: SalesRow[], field: "project_name" | "employee_name" | "lead_source") {
  const groups = new Map<string, SalesRow[]>();
  rows.forEach(row => {
    const key = String(row[field] ?? "Unspecified").trim() || "Unspecified";
    groups.set(key, [...(groups.get(key) ?? []), row]);
  });
  const mapping = Object.fromEntries(["enquiry_count", "site_visit_count", "booking_count", "booking_value", "collected_revenue"].map(value => [value, value]));
  return Array.from(groups, ([name, groupedRows]) => ({ name, ...calculateSalesSummary(groupedRows, mapping) })).sort((left, right) => right.bookings - left.bookings);
}
