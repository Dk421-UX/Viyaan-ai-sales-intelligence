import { Router } from "express";
import { authRouter } from "../modules/auth/auth.routes.js";
import { workspaceRouter } from "../modules/workspaces/workspace.routes.js";
import { employeeRouter } from "../modules/employees/employee.routes.js";
import { customerRouter } from "../modules/customers/customer.routes.js";
import { projectRouter } from "../modules/projects/project.routes.js";
import { conversationRouter } from "../modules/conversations/conversation.routes.js";
import { knowledgeRouter } from "../modules/knowledge/knowledge.routes.js";
import { taskRouter } from "../modules/tasks/task.routes.js";
import { aiRouter } from "../modules/ai/ai.routes.js";
import { adminRouter } from "../modules/admin/admin.routes.js";
import { memoryRouter } from "../modules/memory/memory.routes.js";
import { knowledgeIngestionRouter } from "../modules/knowledge-ingestion/knowledge-ingestion.routes.js";
import { professionalProfileRouter } from "../modules/professional-profile/professional-profile.routes.js";
import { agmTeamsRouter } from "../modules/agm-teams/agm-teams.routes.js";
import { agmWorkspaceRouter } from "../modules/agm-workspace/agm-workspace.routes.js";
import { performanceRouter } from "../modules/performance/performance.routes.js";
import { salesIntelligenceRouter } from "../modules/performance/sales-intelligence.routes.js";
import { customerPulseRouter } from "../modules/customer-pulse/customer-pulse.routes.js";
import { meetingsRouter } from "../modules/meetings/meetings.routes.js";
import { reportsRouter } from "../modules/reports/reports.routes.js";


import { supabaseAdmin } from "../config/supabase.js";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { sendFailure } from "../utils/api-response.js";
import { createInternalSessionToken, type InternalSessionPayload } from "../utils/internal-session-token.js";

export const apiRouter = Router();

const adminLoginSchema = z.object({
  username: z.string().trim().min(1).max(120),
  password: z.string().min(1).max(200)
});

const adminSetupSchema = z.object({
  companyName: z.string().trim().min(2).max(120),
  brandColorPrimary: z.string().trim().max(40).optional(),
  brandColorSecondary: z.string().trim().max(40).optional()
});

// Helper to write admin audit log
async function logAdminAction(adminId: string | null, action: string, resource: string | null, status: string, req: any, metadata: any = {}) {
  try {
    const ip = req.ip || req.headers["x-forwarded-for"] || "unknown";
    const browser = req.headers["user-agent"] || "unknown";
    await supabaseAdmin.from("admin_audit_logs").insert({
      admin_id: adminId,
      action,
      affected_resource: resource,
      status,
      ip_address: ip,
      browser,
      metadata
    });
  } catch (err) {
    console.error("Failed to write admin audit log:", err);
  }
}

// Public workspace configuration and default lookup
apiRouter.get("/workspaces-public/default", async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin.from("workspaces").select("id, name").is("deleted_at", null).limit(1);
    if (error) throw error;
    res.status(200).json({ ok: true, data: data && data.length > 0 ? data[0] : null });
  } catch {
    sendFailure(res, 503, "WORKSPACE_LOOKUP_FAILED", "Workspace configuration is temporarily unavailable.");
  }
});

// Admin login endpoint
apiRouter.post("/admin-public/login", async (req, res) => {
  try {
    const parsed = adminLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      sendFailure(res, 400, "VALIDATION_ERROR", "Enter a valid administrator username and password.");
      return;
    }

    const { username, password } = parsed.data;

    // Lookup administrator
    const { data: admin, error: lookupErr } = await supabaseAdmin
      .from("administrators")
      .select("*")
      .eq("username", username)
      .maybeSingle();

    if (lookupErr) throw lookupErr;
    if (!admin) {
      await logAdminAction(null, "login", username, "failure", req, { reason: "User not found" });
      res.status(401).json({ error: { message: "Invalid administrator credentials" } });
      return;
    }

    // Check lockout
    if (admin.lockout_until && new Date(admin.lockout_until) > new Date()) {
      const waitMinutes = Math.ceil((new Date(admin.lockout_until).getTime() - Date.now()) / 60000);
      sendFailure(res, 423, "ACCOUNT_LOCKED", `Account locked due to multiple failed attempts. Try again in ${waitMinutes} minute(s).`);
      return;
    }

    // Verify password hash
    const match = await bcrypt.compare(password, admin.password_hash);

    if (!match) {
      const attempts = (admin.failed_login_attempts || 0) + 1;
      const updatePayload: Record<string, any> = { failed_login_attempts: attempts };
      
      if (attempts >= 5) {
        // Lockout for 15 minutes
        const lockoutTime = new Date(Date.now() + 15 * 60 * 1000).toISOString();
        updatePayload.lockout_until = lockoutTime;
      }

      await supabaseAdmin.from("administrators").update(updatePayload).eq("id", admin.id);
      await logAdminAction(admin.id, "login", username, "failure", req, { reason: "Password mismatch", attempts });

      sendFailure(res, 401, "INVALID_ADMIN_CREDENTIALS", attempts >= 5 
        ? "Account is locked due to multiple failed login attempts. Try again in 15 minutes." 
        : "Invalid administrator credentials");
      return;
    }

    // Reset failed attempts on success
    await supabaseAdmin.from("administrators").update({ failed_login_attempts: 0, lockout_until: null }).eq("id", admin.id);
    await logAdminAction(admin.id, "login", username, "success", req);

    const { data: workspaces, error } = await supabaseAdmin.from("workspaces").select("id").is("deleted_at", null).limit(1);
    if (error) throw error;

    if (!workspaces || workspaces.length === 0) {
      res.status(200).json({ ok: true, data: { setupRequired: true } });
      return;
    }

    const defaultWorkspace = workspaces[0];
    if (!defaultWorkspace) {
      res.status(200).json({ ok: true, data: { setupRequired: true } });
      return;
    }

    const wsId = defaultWorkspace.id;
    const sessionPayload: InternalSessionPayload = {
      userId: admin.id,
      employeeId: admin.id,
      workspaceId: wsId,
      name: "Administrator",
      position: "Admin",
      role: "admin",
      permissions: ["*"],
      issuedAt: new Date().toISOString()
    };
    const token = createInternalSessionToken(sessionPayload);
    res.status(200).json({ ok: true, data: { token, workspaceId: wsId } });
  } catch {
    sendFailure(res, 503, "ADMIN_LOGIN_FAILED", "Administrator login is temporarily unavailable. Please try again.");
  }
});

// Admin Setup endpoint (creates first workspace if database is empty)
apiRouter.post("/admin-public/setup", async (req, res) => {
  try {
    const parsed = adminSetupSchema.safeParse(req.body);
    if (!parsed.success) {
      sendFailure(res, 400, "VALIDATION_ERROR", "Enter a valid company name.");
      return;
    }
    const { companyName } = parsed.data;

    const { data: existing, error: checkError } = await supabaseAdmin.from("workspaces").select("id").limit(1);
    if (checkError) throw checkError;
    if (existing && existing.length > 0) {
      sendFailure(res, 400, "WORKSPACE_ALREADY_CONFIGURED", "System is already configured with a workspace.");
      return;
    }

    const slug = companyName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "workspace";
    const { data: newWs, error: createError } = await supabaseAdmin
      .from("workspaces")
      .insert({
        name: companyName,
        slug,
        status: "active"
      })
      .select("*")
      .single();
    
    if (createError || !newWs) throw createError;

    // Optional: save custom brand settings in database or settings table. For now return workspace
    const sessionPayload: InternalSessionPayload = {
      userId: "00000000-0000-0000-0000-000000000000",
      employeeId: "00000000-0000-0000-0000-000000000000",
      workspaceId: newWs.id,
      name: "Administrator",
      position: "Admin",
      role: "admin",
      permissions: ["*"],
      issuedAt: new Date().toISOString()
    };
    const token = createInternalSessionToken(sessionPayload);
    res.status(200).json({ ok: true, data: { token, workspaceId: newWs.id } });
  } catch {
    sendFailure(res, 503, "ADMIN_SETUP_FAILED", "Admin setup is temporarily unavailable. Please try again.");
  }
});

apiRouter.use("/auth", authRouter);
apiRouter.use("/admin", adminRouter);
apiRouter.use("/workspaces", workspaceRouter);
apiRouter.use("/employees", employeeRouter);
apiRouter.use("/customers", customerRouter);
apiRouter.use("/projects", projectRouter);
apiRouter.use("/conversations", conversationRouter);
apiRouter.use("/knowledge", knowledgeRouter);
apiRouter.use("/tasks", taskRouter);
apiRouter.use("/ai", aiRouter);
apiRouter.use("/memory", memoryRouter);
apiRouter.use("/knowledge-ingestion", knowledgeIngestionRouter);
apiRouter.use("/professional-profile", professionalProfileRouter);
apiRouter.use("/agm-teams", agmTeamsRouter);
apiRouter.use("/agm-workspace", agmWorkspaceRouter);
apiRouter.use("/performance", performanceRouter);
apiRouter.use("/sales-intelligence", salesIntelligenceRouter);
apiRouter.use("/customer-pulse", customerPulseRouter);
apiRouter.use("/meetings", meetingsRouter);
// Backward-compatible singular alias for older deployed frontend bundles.
// The canonical path is /meetings; keeping the alias prevents a mixed frontend/API
// deployment from presenting a misleading "route does not exist" error.
apiRouter.use("/meeting", meetingsRouter);
apiRouter.use("/reports", reportsRouter);
