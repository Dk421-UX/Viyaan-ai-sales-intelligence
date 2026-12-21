import { Router, type Request } from "express";
import multer from "multer";
import crypto from "node:crypto";
import { z } from "zod";
import { authenticate } from "../../middleware/auth.js";
import { requireWorkspace } from "../../middleware/workspace.js";
import { requireMinimumRole } from "../../middleware/authorization.js";
import { supabaseAdmin } from "../../config/supabase.js";
import { calculateSalesSummary, groupSalesRows, inspectSalesRows, parseSpreadsheet, suggestSalesColumnMappings, type SalesRow } from "./sales-intelligence.js";

export const salesIntelligenceRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });
const mappingSchema = z.record(z.string().max(200), z.string().max(80));
const importSchema = z.object({ mapping: mappingSchema, duplicateMode: z.enum(["skip", "include"]).default("skip") });
salesIntelligenceRouter.use(authenticate, requireWorkspace, requireMinimumRole("manager"));

function parseUpload(req: Request) {
  const file = req.file;
  if (!file) throw Object.assign(new Error("Choose a file."), { status: 400, code: "FILE_REQUIRED" });
  if (!/\.(csv|xlsx|xls)$/i.test(file.originalname)) throw Object.assign(new Error("Supported files are .xlsx, .xls and .csv."), { status: 415, code: "UNSUPPORTED_FILE" });
  return { file, parsed: parseSpreadsheet(file.buffer, file.originalname) };
}

function responseError(res: any, error: any) { return res.status(error.status ?? 400).json({ ok: false, error: { code: error.code ?? "IMPORT_ERROR", message: error.message ?? "Import failed." } }); }

salesIntelligenceRouter.post("/preview", upload.single("file"), async (req, res) => {
  try {
    const { file, parsed } = parseUpload(req);
    const suggestions = suggestSalesColumnMappings(parsed.headers);
    const supplied = req.body.mapping ? mappingSchema.safeParse(JSON.parse(String(req.body.mapping))) : null;
    if (supplied && !supplied.success) return responseError(res, Object.assign(new Error("Column mapping is invalid."), { code: "INVALID_MAPPING" }));
    const mapping = supplied?.success ? supplied.data : Object.fromEntries(suggestions.filter(item => item.suggestion && !item.ambiguous).map(item => [item.header, item.suggestion!]));
    return res.json({ ok: true, data: { filename: file.originalname, sheetName: parsed.sheetName, totalRows: parsed.rows.length, columns: suggestions, mapping, ...inspectSalesRows(parsed.rows, mapping) } });
  } catch (error) { return responseError(res, error); }
});

salesIntelligenceRouter.post("/import", upload.single("file"), async (req, res) => {
  try {
    const body = importSchema.parse({ mapping: JSON.parse(String(req.body.mapping ?? "{}")), duplicateMode: req.body.duplicateMode ?? "skip" });
    const { file, parsed } = parseUpload(req);
    const workspaceId = req.auth!.workspace!.workspaceId;
    const uploadedBy = req.auth!.workspace!.employeeId;
    const sourceHash = crypto.createHash("sha256").update(file.buffer).digest("hex");
    const { data: existing } = await supabaseAdmin.from("sales_imports").select("id").eq("workspace_id", workspaceId).eq("source_hash", sourceHash).maybeSingle();
    if (existing) return res.status(409).json({ ok: false, error: { code: "DUPLICATE_IMPORT", message: "This exact file was already imported.", importId: existing.id } });
    const { data: history, error: historyError } = await supabaseAdmin.from("sales_imports").insert({ workspace_id: workspaceId, uploaded_by: uploadedBy, filename: file.originalname, source_hash: sourceHash, status: "processing", total_rows: parsed.rows.length }).select("id").single();
    if (historyError || !history) throw Object.assign(new Error("Could not create import history."), { status: 503, code: "IMPORT_HISTORY_FAILED" });
    const seen = new Set<string>();
    const rows = parsed.rows.map((row, index) => ({ workspace_id: workspaceId, import_id: history.id, source_row: index + 2, record_hash: crypto.createHash("sha256").update(JSON.stringify(row)).digest("hex"), raw_data: row, mapped_data: Object.fromEntries(Object.entries(body.mapping).map(([header, field]) => [field, row[header] ?? null])) })).filter(row => body.duplicateMode === "include" || !seen.has(row.record_hash) && (seen.add(row.record_hash), true));
    const { error: rowError } = rows.length ? await supabaseAdmin.from("sales_import_rows").insert(rows) : { error: null };
    if (rowError) { await supabaseAdmin.from("sales_imports").update({ status: "failed", error_count: rows.length, completed_at: new Date().toISOString() }).eq("id", history.id); throw Object.assign(new Error("Validated rows could not be persisted."), { status: 503, code: "IMPORT_PERSIST_FAILED" }); }
    await supabaseAdmin.from("sales_imports").update({ status: "completed", imported_rows: rows.length, skipped_rows: parsed.rows.length - rows.length, completed_at: new Date().toISOString(), mapping: body.mapping }).eq("id", history.id);
    return res.status(201).json({ ok: true, data: { importId: history.id, totalRows: parsed.rows.length, importedRows: rows.length, skippedRows: parsed.rows.length - rows.length, summary: calculateSalesSummary(parsed.rows, body.mapping) } });
  } catch (error) { return responseError(res, error); }
});

salesIntelligenceRouter.get("/imports", async (req, res) => {
  const workspaceId = req.auth!.workspace!.workspaceId;
  const { data, error } = await supabaseAdmin.from("sales_imports").select("id,filename,status,total_rows,imported_rows,skipped_rows,error_count,created_at,completed_at").eq("workspace_id", workspaceId).order("created_at", { ascending: false }).limit(50);
  if (error) return responseError(res, Object.assign(new Error("Could not load import history."), { status: 503 }));
  return res.json({ ok: true, data: data ?? [] });
});

salesIntelligenceRouter.get("/summary", async (req, res) => {
  const workspaceId = req.auth!.workspace!.workspaceId;
  const { data, error } = await supabaseAdmin.from("sales_import_rows").select("mapped_data").eq("workspace_id", workspaceId).limit(10000);
  if (error) return responseError(res, Object.assign(new Error("Could not load sales analytics."), { status: 503 }));
  const rows = (data ?? []).map(item => item.mapped_data as SalesRow);
  const mapping = Object.fromEntries(["enquiry_count", "site_visit_count", "booking_count", "booking_value", "collected_revenue"].map(field => [field, field]));
  const summary = calculateSalesSummary(rows, mapping);
  return res.json({ ok: true, data: { asOf: new Date().toISOString(), ...summary, byProject: groupSalesRows(rows, "project_name"), byEmployee: groupSalesRows(rows, "employee_name"), byLeadSource: groupSalesRows(rows, "lead_source"), dataQuality: { sourceRows: rows.length, reliable: rows.length > 0, note: rows.length ? "Calculated from imported source rows." : "No imported sales rows are available." } } });
});

salesIntelligenceRouter.post("/analyst", async (req, res) => {
  const question = String(req.body?.question ?? "").trim();
  if (!question) return responseError(res, Object.assign(new Error("Ask a question about the imported sales data."), { status: 400, code: "QUESTION_REQUIRED" }));
  const workspaceId = req.auth!.workspace!.workspaceId;
  const { data, error } = await supabaseAdmin.from("sales_import_rows").select("mapped_data,created_at").eq("workspace_id", workspaceId).limit(10000);
  if (error) return responseError(res, Object.assign(new Error("Could not load sales evidence."), { status: 503, code: "ANALYST_DATA_UNAVAILABLE" }));
  const rows = (data ?? []).map(item => item.mapped_data as SalesRow);
  const mapping = Object.fromEntries(["enquiry_count", "site_visit_count", "booking_count", "booking_value", "collected_revenue"].map(field => [field, field]));
  const summary = calculateSalesSummary(rows, mapping);
  const lower = question.toLowerCase();
  const groups = lower.includes("employee") ? groupSalesRows(rows, "employee_name") : lower.includes("source") ? groupSalesRows(rows, "lead_source") : groupSalesRows(rows, "project_name");
  const top = groups[0];
  const answer = !rows.length ? "There is not enough imported sales data to answer that yet." : lower.includes("collect") || lower.includes("revenue") ? `Collected revenue is ${summary.collectedRevenue}. Booking value is ${summary.bookingValue}; these are separate measures. Outstanding value is ${summary.outstandingValue}.` : lower.includes("convert") ? `The imported dataset contains ${summary.enquiries} enquiries and ${summary.bookings} bookings, for a conversion rate of ${summary.conversionRate === null ? "unavailable" : `${(summary.conversionRate * 100).toFixed(1)}%`}.` : top ? `${top.name} is the leading ${lower.includes("employee") ? "employee" : lower.includes("source") ? "source" : "project"} in the imported data by bookings (${top.bookings}), with booking value ${top.bookingValue}.` : "The imported data does not contain enough grouped dimensions for that question.";
  return res.json({ ok: true, data: { question, answer, evidence: { summary, selectedGroup: top ?? null, source: "sales_import_rows", asOf: new Date().toISOString() }, caveat: rows.length ? "Numerical values are deterministic calculations from imported rows." : "No verified data is available." } });
});
