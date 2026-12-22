import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/auth.js";
import { requireWorkspace } from "../../middleware/workspace.js";
import { requireMinimumRole } from "../../middleware/authorization.js";
import { supabaseAdmin } from "../../config/supabase.js";
import { calculateSalesSummary, type SalesRow } from "../performance/sales-intelligence.js";

export const meetingsRouter = Router();
const uuid = z.string().uuid();
const meetingSchema = z.object({ title: z.string().trim().min(2).max(200), meetingType: z.string().trim().max(60).default("sales_review"), scheduledAt: z.string().datetime(), objectives: z.array(z.string().trim().min(1).max(300)).max(20).default([]), agenda: z.string().max(10000).default(""), participantIds: z.array(uuid).max(100).default([]) });
const actionSchema = z.object({ title: z.string().trim().min(2).max(200), description: z.string().max(5000).default(""), assignedEmployeeId: uuid.nullable().default(null), relatedProjectId: uuid.nullable().default(null), priority: z.enum(["low", "normal", "high", "urgent"]).default("normal"), dueAt: z.string().datetime().nullable().default(null) });
const summarySchema = z.object({ summary: z.string().trim().min(20).max(30000) });
meetingsRouter.use(authenticate, requireWorkspace, requireMinimumRole("manager"));

function migrationError(error: any, code: string, message: string) {
  const text = String(error?.message ?? "").toLowerCase();
  const missing = error?.code === "42P01" || error?.code === "42703" || String(error?.code ?? "").startsWith("PGRST") || text.includes("does not exist") || text.includes("could not find the table");
  return missing ? { status: 503, body: { ok: false, error: { code, message } } } : null;
}

meetingsRouter.get("/", async (req, res) => {
  const workspaceId = req.auth!.workspace!.workspaceId;
  const [{ data: meetings, error }, { data: actions, error: actionError }] = await Promise.all([
    supabaseAdmin.from("sales_meetings").select("*, sales_meeting_participants(employee_id)").eq("workspace_id", workspaceId).order("scheduled_at", { ascending: false }).limit(100),
    supabaseAdmin.from("sales_meeting_actions").select("*, employees:assigned_employee_id(full_name), projects:related_project_id(name)").eq("workspace_id", workspaceId).order("due_at", { ascending: true }).limit(200)
  ]);
  if (error || actionError) {
    const schema = migrationError(error || actionError, "MEETING_MIGRATION_REQUIRED", "Meeting storage is not installed. Apply database migration 020_meeting_intelligence.sql, then try again.");
    return res.status(schema?.status ?? 503).json(schema?.body ?? { ok: false, error: { code: "MEETINGS_UNAVAILABLE", message: "Meeting data is temporarily unavailable." } });
  }
  return res.json({ ok: true, data: { meetings: meetings ?? [], actions: actions ?? [] } });
});

meetingsRouter.get("/preparation/context", async (req, res) => {
  const workspaceId = req.auth!.workspace!.workspaceId;
  const { data, error } = await supabaseAdmin.from("sales_import_rows").select("mapped_data").eq("workspace_id", workspaceId).in("quality_status", ["valid", "warning"]).limit(20_000);
  if (error) {
    const schema = migrationError(error, "INTELLIGENCE_MIGRATION_REQUIRED", "Business context is not available until sales intelligence migrations 019–022 are applied.");
    return res.status(schema?.status ?? 503).json(schema?.body ?? { ok: false, error: { code: "PREPARATION_CONTEXT_UNAVAILABLE", message: "Meeting preparation context is temporarily unavailable." } });
  }
  const rows = (data ?? []).map(item => item.mapped_data as SalesRow);
  return res.json({ ok: true, data: { summary: calculateSalesSummary(rows, Object.fromEntries(["enquiry_count", "site_visit_count", "booking_count", "booking_value", "collected_revenue"].map(field => [field, field]))), sourceRows: rows.length, note: rows.length ? "Context is calculated from valid imported rows." : "No valid imported sales rows are available yet." } });
});

meetingsRouter.get("/:id", async (req, res) => {
  const workspaceId = req.auth!.workspace!.workspaceId;
  const [{ data: meeting, error }, { data: actions, error: actionError }] = await Promise.all([
    supabaseAdmin.from("sales_meetings").select("*, sales_meeting_participants(employee_id)").eq("id", req.params.id).eq("workspace_id", workspaceId).single(),
    supabaseAdmin.from("sales_meeting_actions").select("*").eq("meeting_id", req.params.id).eq("workspace_id", workspaceId).order("due_at", { ascending: true })
  ]);
  if (error || !meeting || actionError) return res.status(404).json({ ok: false, error: { code: "MEETING_NOT_FOUND", message: "Meeting was not found." } });
  return res.json({ ok: true, data: { ...meeting, actions: actions ?? [] } });
});

meetingsRouter.post("/", async (req, res) => {
  const parsed = meetingSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ ok: false, error: { code: "INVALID_MEETING", message: "Provide a title and valid meeting date." } });
  const workspaceId = req.auth!.workspace!.workspaceId;
  const { participantIds, ...meetingInput } = parsed.data;
  const { data, error } = await supabaseAdmin.from("sales_meetings").insert({ workspace_id: workspaceId, created_by: req.auth!.workspace!.employeeId, title: meetingInput.title, meeting_type: meetingInput.meetingType, scheduled_at: meetingInput.scheduledAt, objectives: meetingInput.objectives, agenda: meetingInput.agenda }).select("*").single();
  if (error || !data) {
    const schema = migrationError(error, "MEETING_MIGRATION_REQUIRED", "Meeting storage is not installed. Apply database migration 020_meeting_intelligence.sql, then try again.");
    return res.status(schema?.status ?? 503).json(schema?.body ?? { ok: false, error: { code: "MEETING_CREATE_FAILED", message: "Meeting could not be saved." } });
  }
  if (participantIds.length) {
    const { error: participantError } = await supabaseAdmin.from("sales_meeting_participants").insert(participantIds.map(employeeId => ({ meeting_id: data.id, employee_id: employeeId })));
    if (participantError) {
      await supabaseAdmin.from("sales_meetings").delete().eq("id", data.id).eq("workspace_id", workspaceId);
      return res.status(503).json({ ok: false, error: { code: "MEETING_PARTICIPANTS_FAILED", message: "Meeting participants could not be saved, so the meeting was not created." } });
    }
  }
  return res.status(201).json({ ok: true, data: { ...data, participantIds } });
});

meetingsRouter.post("/import-summary/preview", async (req, res) => {
  const parsed = summarySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ ok: false, error: { code: "INVALID_SUMMARY", message: "Paste a meeting summary of at least 20 characters." } });
  const lines = parsed.data.summary.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const decisions = lines.filter(line => /^(decision|decided)\s*:/i.test(line)).map(line => line.replace(/^(decision|decided)\s*:\s*/i, ""));
  const actions = lines.filter(line => /^(action|todo|task)\s*:/i.test(line)).map(line => ({ title: line.replace(/^(action|todo|task)\s*:\s*/i, ""), description: "Extracted from the pasted ChatGPT Go meeting summary.", priority: "normal", dueAt: null }));
  return res.json({ ok: true, data: { decisions, actions, requiresConfirmation: true, note: "Nothing has been saved. Review the extracted items and explicitly confirm them." } });
});

meetingsRouter.post("/import-summary/confirm", async (req, res) => {
  const body = z.object({ meetingId: uuid, decisions: z.array(z.string().trim().min(1).max(500)).max(50), actions: z.array(actionSchema).max(50) }).safeParse(req.body);
  if (!body.success) return res.status(400).json({ ok: false, error: { code: "INVALID_CONFIRMATION", message: "Confirm with a valid meeting and reviewed items." } });
  const workspaceId = req.auth!.workspace!.workspaceId;
  const { data: meeting, error: meetingError } = await supabaseAdmin.from("sales_meetings").update({ decisions: body.data.decisions, updated_at: new Date().toISOString() }).eq("id", body.data.meetingId).eq("workspace_id", workspaceId).select("id").single();
  if (meetingError || !meeting) return res.status(404).json({ ok: false, error: { code: "MEETING_NOT_FOUND", message: "Meeting was not found." } });
  const actionRows = body.data.actions.map(action => ({ workspace_id: workspaceId, meeting_id: body.data.meetingId, title: action.title, description: action.description, assigned_employee_id: action.assignedEmployeeId, related_project_id: action.relatedProjectId, priority: action.priority, due_at: action.dueAt }));
  const { data: saved, error } = actionRows.length ? await supabaseAdmin.from("sales_meeting_actions").insert(actionRows).select("*") : { data: [], error: null };
  if (error) return res.status(503).json({ ok: false, error: { code: "SUMMARY_SAVE_FAILED", message: "Reviewed meeting items could not be saved." } });
  return res.status(201).json({ ok: true, data: { meetingId: body.data.meetingId, decisionsSaved: body.data.decisions.length, actions: saved ?? [] } });
});

meetingsRouter.patch("/:id", async (req, res) => {
  const workspaceId = req.auth!.workspace!.workspaceId;
  const allowed = z.object({ title: z.string().trim().min(2).max(200).optional(), meetingType: z.string().trim().max(60).optional(), scheduledAt: z.string().datetime().optional(), objectives: z.array(z.string().trim().min(1).max(300)).max(20).optional(), agenda: z.string().max(10000).optional(), notes: z.string().max(30000).optional(), summary: z.string().max(10000).optional(), decisions: z.array(z.string().max(500)).max(50).optional(), status: z.enum(["scheduled", "completed", "cancelled"]).optional(), participantIds: z.array(uuid).max(100).optional() }).safeParse(req.body);
  if (!allowed.success) return res.status(400).json({ ok: false, error: { code: "INVALID_MEETING_UPDATE", message: "Meeting update is invalid." } });
  const input = allowed.data;
  const { participantIds, meetingType, scheduledAt, ...rest } = input;
  const updates = { ...rest, ...(meetingType === undefined ? {} : { meeting_type: meetingType }), ...(scheduledAt === undefined ? {} : { scheduled_at: scheduledAt }), updated_at: new Date().toISOString() };
  const { data, error } = await supabaseAdmin.from("sales_meetings").update(updates).eq("id", req.params.id).eq("workspace_id", workspaceId).select("*").single();
  if (error || !data) return res.status(404).json({ ok: false, error: { code: "MEETING_NOT_FOUND", message: "Meeting was not found." } });
  if (participantIds) {
    await supabaseAdmin.from("sales_meeting_participants").delete().eq("meeting_id", req.params.id);
    if (participantIds.length) await supabaseAdmin.from("sales_meeting_participants").insert(participantIds.map(employeeId => ({ meeting_id: req.params.id, employee_id: employeeId })));
  }
  return res.json({ ok: true, data: { ...data, participantIds: participantIds ?? undefined } });
});

meetingsRouter.post("/:id/actions", async (req, res) => {
  const parsed = actionSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ ok: false, error: { code: "INVALID_ACTION", message: "Provide an action title and valid fields." } });
  const workspaceId = req.auth!.workspace!.workspaceId;
  const { data, error } = await supabaseAdmin.from("sales_meeting_actions").insert({ workspace_id: workspaceId, meeting_id: req.params.id, title: parsed.data.title, description: parsed.data.description, assigned_employee_id: parsed.data.assignedEmployeeId, related_project_id: parsed.data.relatedProjectId, priority: parsed.data.priority, due_at: parsed.data.dueAt }).select("*").single();
  if (error) return res.status(503).json({ ok: false, error: { code: "ACTION_CREATE_FAILED", message: "Action item could not be saved." } });
  return res.status(201).json({ ok: true, data });
});

meetingsRouter.patch("/actions/:actionId", async (req, res) => {
  const status = z.enum(["pending", "in_progress", "completed", "overdue", "cancelled"]).safeParse(req.body.status);
  if (!status.success) return res.status(400).json({ ok: false, error: { code: "INVALID_ACTION_STATUS", message: "Choose a valid action status." } });
  const { data, error } = await supabaseAdmin.from("sales_meeting_actions").update({ status: status.data, completed_at: status.data === "completed" ? new Date().toISOString() : null, updated_at: new Date().toISOString() }).eq("id", req.params.actionId).eq("workspace_id", req.auth!.workspace!.workspaceId).select("*").single();
  if (error) return res.status(404).json({ ok: false, error: { code: "ACTION_NOT_FOUND", message: "Action item was not found." } });
  return res.json({ ok: true, data });
});
