import { Router, type Request } from "express";
import multer from "multer";
import crypto from "node:crypto";
import { z } from "zod";
import { authenticate } from "../../middleware/auth.js";
import { requireWorkspace } from "../../middleware/workspace.js";
import { requireMinimumRole } from "../../middleware/authorization.js";
import { supabaseAdmin } from "../../config/supabase.js";
import { calculateLeadIntelligence, calculateSalesSummary, classifyDataset, filterSalesRows, groupSalesRows, inspectSalesRows, parseSpreadsheet, suggestSalesColumnMappings, type SalesRow } from "./sales-intelligence.js";
import { TtlCache } from "../../utils/ttl-cache.js";

export const salesIntelligenceRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 10 } });
const mappingSchema = z.record(z.string().max(200), z.string().max(80));
const importSchema = z.object({ mapping: mappingSchema, duplicateMode: z.enum(["skip", "include"]).default("skip"), datasetType: z.string().trim().max(80).default("sales_report"), reportingPeriodStart: z.string().date().nullable().default(null), reportingPeriodEnd: z.string().date().nullable().default(null) });
const summaryCache = new TtlCache<{ asOf: string; rows: number; enquiries: number; visits: number; bookings: number; bookingValue: number; collectedRevenue: number; outstandingValue: number; conversionRate: number | null; enquiryToVisitRate: number | null; visitToBookingRate: number | null; byProject: unknown[]; byEmployee: unknown[]; byLeadSource: unknown[]; leadIntelligence: ReturnType<typeof calculateLeadIntelligence>; dataQuality: { sourceRows: number; reliable: boolean; note: string } }>(10_000);
salesIntelligenceRouter.use(authenticate, requireWorkspace, requireMinimumRole("manager"));

function parseUploads(req: Request) {
  const files = req.file ? [req.file] : Array.isArray(req.files) ? req.files : Object.values(req.files ?? {}).flat();
  if (!files.length) throw Object.assign(new Error("Choose at least one report file."), { status: 400, code: "FILE_REQUIRED" });
  files.forEach(file => {
    if (!/\.(csv|xlsx|xls)$/i.test(file.originalname)) throw Object.assign(new Error("Supported files are .xlsx, .xls and .csv."), { status: 415, code: "UNSUPPORTED_FILE" });
  });
  const parsedFiles = files.map(file => ({ file, parsed: parseSpreadsheet(file.buffer, file.originalname) }));
  const rows = parsedFiles.flatMap(({ file, parsed }) => parsed.rows.map(row => ({ ...row, source_file: file.originalname })));
  const headers = Array.from(new Set(parsedFiles.flatMap(({ parsed }) => parsed.headers)));
  const sheetNames = parsedFiles.flatMap(({ file, parsed }) => parsed.sheetNames.map(sheet => `${file.originalname} / ${sheet}`));
  return { files, parsed: { sheetName: sheetNames.join(", "), sheetNames, headers, rows } };
}

function responseError(res: any, error: any) { return res.status(error.status ?? 400).json({ ok: false, error: { code: error.code ?? "IMPORT_ERROR", message: error.message ?? "Import failed." } }); }
function isSchemaError(error: any) { const text = String(error?.message ?? "").toLowerCase(); return error?.code === "42P01" || error?.code === "42703" || String(error?.code ?? "").startsWith("PGRST") || text.includes("does not exist") || text.includes("could not find the table"); }

async function readUsableRows(workspaceId: string, limit: number) {
  let result: any = await supabaseAdmin.from("sales_import_rows").select("mapped_data,quality_status").eq("workspace_id", workspaceId).in("quality_status", ["valid", "warning"]).limit(limit);
  const message = String(result.error?.message ?? "").toLowerCase();
  if (result.error && (result.error.code === "42703" || String(result.error.code ?? "").startsWith("PGRST") || message.includes("quality_status"))) {
    result = await supabaseAdmin.from("sales_import_rows").select("mapped_data").eq("workspace_id", workspaceId).limit(limit);
  }
  return result;
}

const uploadReports = upload.fields([{ name: "file", maxCount: 1 }, { name: "files", maxCount: 10 }]);

salesIntelligenceRouter.post("/preview", uploadReports, async (req, res) => {
  try {
    const { files, parsed } = parseUploads(req);
    const suggestions = suggestSalesColumnMappings(parsed.headers);
    const supplied = req.body.mapping ? mappingSchema.safeParse(JSON.parse(String(req.body.mapping))) : null;
    if (supplied && !supplied.success) return responseError(res, Object.assign(new Error("Column mapping is invalid."), { code: "INVALID_MAPPING" }));
    const mapping = supplied?.success ? supplied.data : Object.fromEntries(suggestions.filter(item => item.suggestion && !item.ambiguous).map(item => [item.header, item.suggestion!]));
    const classification = classifyDataset(parsed.headers);
    return res.json({ ok: true, data: { filename: files.map(file => file.originalname).join(", "), fileCount: files.length, sheetName: parsed.sheetName, totalRows: parsed.rows.length, columns: suggestions, mapping, classification, suggestedDatasetType: classification[0]?.type ?? "custom_business_report", ...inspectSalesRows(parsed.rows, mapping) } });
  } catch (error) { return responseError(res, error); }
});

salesIntelligenceRouter.post("/import", uploadReports, async (req, res) => {
  try {
    const body = importSchema.parse({ mapping: JSON.parse(String(req.body.mapping ?? "{}")), duplicateMode: req.body.duplicateMode ?? "skip", datasetType: req.body.datasetType || "sales_report", reportingPeriodStart: req.body.reportingPeriodStart || null, reportingPeriodEnd: req.body.reportingPeriodEnd || null });
    const { files, parsed } = parseUploads(req);
    const workspaceId = req.auth!.workspace!.workspaceId;
    const uploadedBy = req.auth!.workspace!.employeeId;
    const sourceHash = crypto.createHash("sha256").update(Buffer.concat(files.map(file => file.buffer))).digest("hex");
    const classification = classifyDataset(parsed.headers);
    const { data: existing } = await supabaseAdmin.from("sales_imports").select("id").eq("workspace_id", workspaceId).eq("source_hash", sourceHash).maybeSingle();
    if (existing) return res.status(409).json({ ok: false, error: { code: "DUPLICATE_IMPORT", message: "This exact file was already imported.", importId: existing.id } });
    const { data: history, error: historyError } = await supabaseAdmin.from("sales_imports").insert({ workspace_id: workspaceId, uploaded_by: uploadedBy, filename: files.map(file => file.originalname).join(", "), source_hash: sourceHash, status: "processing", total_rows: parsed.rows.length, dataset_type: body.datasetType, reporting_period_start: body.reportingPeriodStart, reporting_period_end: body.reportingPeriodEnd, source_files: files.map(file => file.originalname), classification: classification[0] ?? null }).select("id").single();
    if (historyError || !history) throw Object.assign(new Error(isSchemaError(historyError) ? "Import storage is not ready. Apply migrations 019_sales_intelligence_imports.sql through 022_flexible_intelligence_datasets.sql, then try again." : "Could not create import history."), { status: 503, code: isSchemaError(historyError) ? "IMPORT_MIGRATION_REQUIRED" : "IMPORT_HISTORY_FAILED" });
    const seen = new Set<string>();
    const quality = inspectSalesRows(parsed.rows, body.mapping).quality;
    const issueByRow = new Map<number, typeof quality.issues>(); quality.issues.forEach(issue => issueByRow.set(issue.row, [...(issueByRow.get(issue.row) ?? []), issue]));
    const rows = parsed.rows.map((row, index) => { const sourceRow = row as SalesRow; const recordHash = crypto.createHash("sha256").update(JSON.stringify(sourceRow)).digest("hex"); const duplicate = seen.has(recordHash); seen.add(recordHash); const issues = issueByRow.get(index + 2) ?? []; const mappedHeaders = new Set(Object.keys(body.mapping)); const customData = Object.fromEntries(Object.entries(sourceRow).filter(([header]) => !mappedHeaders.has(header) && !["source_sheet", "source_file"].includes(header))); return { workspace_id: workspaceId, import_id: history.id, source_row: index + 2, record_hash: recordHash, raw_data: sourceRow, custom_data: customData, mapped_data: Object.fromEntries(Object.entries(body.mapping).filter(([, field]) => Boolean(field)).map(([header, field]) => [field, sourceRow[header] ?? null])), quality_status: duplicate ? "duplicate" : issues.length ? "invalid" : "valid", validation_issues: issues }; }).filter(row => body.duplicateMode === "include" || row.quality_status !== "duplicate");
    const { error: rowError } = rows.length ? await supabaseAdmin.from("sales_import_rows").insert(rows) : { error: null };
    if (rowError) { await supabaseAdmin.from("sales_imports").update({ status: "failed", error_count: rows.length, completed_at: new Date().toISOString() }).eq("id", history.id); throw Object.assign(new Error(isSchemaError(rowError) ? "Import columns are not ready. Apply migration 022_flexible_intelligence_datasets.sql, then try again." : "Validated rows could not be persisted."), { status: 503, code: isSchemaError(rowError) ? "IMPORT_MIGRATION_REQUIRED" : "IMPORT_PERSIST_FAILED" }); }
    const validRows = rows.filter(row => row.quality_status === "valid" || row.quality_status === "warning").length;
    const invalidRows = rows.filter(row => row.quality_status === "invalid").length;
    const duplicateRows = parsed.rows.length - rows.length;
    await supabaseAdmin.from("sales_imports").update({ status: "completed", imported_rows: validRows, skipped_rows: duplicateRows, error_count: invalidRows, completed_at: new Date().toISOString(), mapping: body.mapping }).eq("id", history.id);
    summaryCache.deleteByPrefix(`${workspaceId}:`);
    const validMappedRows = rows.filter(row => row.quality_status === "valid" || row.quality_status === "warning").map(row => row.mapped_data as SalesRow);
    return res.status(201).json({ ok: true, data: { importId: history.id, totalRows: parsed.rows.length, importedRows: validRows, invalidRows, skippedRows: duplicateRows, datasetType: body.datasetType, classification, summary: calculateSalesSummary(validMappedRows, Object.fromEntries(Object.values(body.mapping).filter(Boolean).map(field => [field, field]))), leadIntelligence: calculateLeadIntelligence(validMappedRows) } });
  } catch (error) { return responseError(res, error); }
});

salesIntelligenceRouter.get("/imports", async (req, res) => {
  const workspaceId = req.auth!.workspace!.workspaceId;
  const { data, error } = await supabaseAdmin.from("sales_imports").select("id,filename,status,dataset_type,reporting_period_start,reporting_period_end,total_rows,imported_rows,skipped_rows,error_count,created_at,completed_at").eq("workspace_id", workspaceId).order("created_at", { ascending: false }).limit(50);
  if (error) return responseError(res, Object.assign(new Error("Could not load import history."), { status: 503 }));
  return res.json({ ok: true, data: data ?? [] });
});

salesIntelligenceRouter.get("/summary", async (req, res) => {
  const workspaceId = req.auth!.workspace!.workspaceId;
  const cacheKey = `${workspaceId}:${JSON.stringify(req.query)}`;
  const cached = summaryCache.get(cacheKey);
  if (cached) return res.json({ ok: true, data: cached });
  const { data, error } = await readUsableRows(workspaceId, 20000);
  if (error) return responseError(res, Object.assign(new Error("Could not load sales analytics."), { status: 503 }));
  const rows = filterSalesRows((data ?? []).map((item: any) => item.mapped_data as SalesRow), { from: typeof req.query.from === "string" ? req.query.from : undefined, to: typeof req.query.to === "string" ? req.query.to : undefined, project: typeof req.query.project === "string" ? req.query.project : undefined, employee: typeof req.query.employee === "string" ? req.query.employee : undefined, source: typeof req.query.source === "string" ? req.query.source : undefined });
  const mapping = Object.fromEntries(["enquiry_count", "site_visit_count", "booking_count", "booking_value", "collected_revenue"].map(field => [field, field]));
  const summary = calculateSalesSummary(rows, mapping);
  const result = { asOf: new Date().toISOString(), ...summary, byProject: groupSalesRows(rows, "project_name"), byEmployee: groupSalesRows(rows, "employee_name"), byLeadSource: groupSalesRows(rows, "lead_source"), leadIntelligence: calculateLeadIntelligence(rows), dataQuality: { sourceRows: rows.length, reliable: rows.length > 0, note: rows.length ? "Calculated from valid imported source rows." : "No valid imported sales rows are available." } };
  summaryCache.set(cacheKey, result);
  return res.json({ ok: true, data: result });
});

salesIntelligenceRouter.post("/analyst", async (req, res) => {
  const question = String(req.body?.question ?? "").trim();
  if (!question) return responseError(res, Object.assign(new Error("Ask a question about the imported sales data."), { status: 400, code: "QUESTION_REQUIRED" }));
  const workspaceId = req.auth!.workspace!.workspaceId;
  const { data, error } = await readUsableRows(workspaceId, 10000);
  if (error) return responseError(res, Object.assign(new Error("Could not load sales evidence."), { status: 503, code: "ANALYST_DATA_UNAVAILABLE" }));
  const rows = (data ?? []).map((item: any) => item.mapped_data as SalesRow);
  const mapping = Object.fromEntries(["enquiry_count", "site_visit_count", "booking_count", "booking_value", "collected_revenue"].map(field => [field, field]));
  const summary = calculateSalesSummary(rows, mapping);
  const lower = question.toLowerCase();
  const groups = lower.includes("employee") ? groupSalesRows(rows, "employee_name") : lower.includes("source") ? groupSalesRows(rows, "lead_source") : groupSalesRows(rows, "project_name");
  const top = groups[0];
  const answer = !rows.length ? "There is not enough imported sales data to answer that yet." : lower.includes("collect") || lower.includes("revenue") ? `Collected revenue is ${summary.collectedRevenue}. Booking value is ${summary.bookingValue}; these are separate measures. Outstanding value is ${summary.outstandingValue}.` : lower.includes("convert") ? `The imported dataset contains ${summary.enquiries} enquiries and ${summary.bookings} bookings, for a conversion rate of ${summary.conversionRate === null ? "unavailable" : `${(summary.conversionRate * 100).toFixed(1)}%`}.` : top ? `${top.name} is the leading ${lower.includes("employee") ? "employee" : lower.includes("source") ? "source" : "project"} in the imported data by bookings (${top.bookings}), with booking value ${top.bookingValue}.` : "The imported data does not contain enough grouped dimensions for that question.";
  return res.json({ ok: true, data: { question, answer, evidence: { summary, selectedGroup: top ?? null, source: "sales_import_rows", asOf: new Date().toISOString() }, caveat: rows.length ? "Numerical values are deterministic calculations from imported rows." : "No verified data is available." } });
});
