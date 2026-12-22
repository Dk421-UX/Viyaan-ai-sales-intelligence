import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/auth.js";
import { requireWorkspace } from "../../middleware/workspace.js";
import { requireMinimumRole } from "../../middleware/authorization.js";
import { supabaseAdmin } from "../../config/supabase.js";

export const meetingsRouter = Router();
const meetingSchema = z.object({ title: z.string().trim().min(2).max(200), meetingType: z.string().trim().max(60).default("sales_review"), scheduledAt: z.string().datetime(), objectives: z.array(z.string().trim().min(1).max(300)).max(20).default([]), agenda: z.string().max(10000).default("") });
const actionSchema = z.object({ title: z.string().trim().min(2).max(200), description: z.string().max(5000).default(""), assignedEmployeeId: z.string().uuid().nullable().default(null), relatedProjectId: z.string().uuid().nullable().default(null), priority: z.enum(["low", "normal", "high", "urgent"]).default("normal"), dueAt: z.string().datetime().nullable().default(null) });
const summarySchema = z.object({ summary: z.string().trim().min(20).max(30000) });
meetingsRouter.use(authenticate, requireWorkspace, requireMinimumRole("manager"));

meetingsRouter.get("/", async (req, res) => {
  const workspaceId = req.auth!.workspace!.workspaceId;
  const [{ data: meetings, error }, { data: actions, error: actionError }] = await Promise.all([
    supabaseAdmin.from("sales_meetings").select("*, sales_meeting_participants(employee_id)").eq("workspace_id", workspaceId).order("scheduled_at", { ascending: false }).limit(100),
    supabaseAdmin.from("sales_meeting_actions").select("*, employees:assigned_employee_id(full_name), projects:related_project_id(name)").eq("workspace_id", workspaceId).order("due_at", { ascending: true }).limit(200)
  ]);
  if (error || actionError) return res.status(503).json({ ok: false, error: { code: "MEETINGS_UNAVAILABLE", message: "Meeting data is temporarily unavailable." } });
  return res.json({ ok: true, data: { meetings: meetings ?? [], actions: actions ?? [] } });
});

meetingsRouter.post("/", async (req, res) => {
  const parsed = meetingSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ ok: false, error: { code: "INVALID_MEETING", message: "Provide a title and valid meeting date." } });
  const workspaceId = req.auth!.workspace!.workspaceId;
  const { data, error } = await supabaseAdmin.from("sales_meetings").insert({ workspace_id: workspaceId, created_by: req.auth!.workspace!.employeeId, title: parsed.data.title, meeting_type: parsed.data.meetingType, scheduled_at: parsed.data.scheduledAt, objectives: parsed.data.objectives, agenda: parsed.data.agenda }).select("*").single();
  if (error) return res.status(503).json({ ok: false, error: { code: "MEETING_CREATE_FAILED", message: "Meeting could not be saved." } });
  return res.status(201).json({ ok: true, data });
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
  const body = z.object({ meetingId: z.string().uuid(), decisions: z.array(z.string().trim().min(1).max(500)).max(50), actions: z.array(actionSchema).max(50) }).safeParse(req.body);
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
  const allowed = z.object({ notes: z.string().max(30000).optional(), summary: z.string().max(10000).optional(), decisions: z.array(z.string().max(500)).max(50).optional(), status: z.enum(["scheduled", "completed", "cancelled"]).optional() }).safeParse(req.body);
  if (!allowed.success) return res.status(400).json({ ok: false, error: { code: "INVALID_MEETING_UPDATE", message: "Meeting update is invalid." } });
  const { data, error } = await supabaseAdmin.from("sales_meetings").update({ ...(allowed.data.notes === undefined ? {} : { notes: allowed.data.notes }), ...(allowed.data.summary === undefined ? {} : { summary: allowed.data.summary }), ...(allowed.data.decisions === undefined ? {} : { decisions: allowed.data.decisions }), ...(allowed.data.status === undefined ? {} : { status: allowed.data.status }), updated_at: new Date().toISOString() }).eq("id", req.params.id).eq("workspace_id", workspaceId).select("*").single();
  if (error) return res.status(404).json({ ok: false, error: { code: "MEETING_NOT_FOUND", message: "Meeting was not found." } });
  return res.json({ ok: true, data });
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
