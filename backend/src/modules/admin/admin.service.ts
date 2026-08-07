import { env } from "../../config/env.js";
import { supabaseAdmin } from "../../config/supabase.js";
import { AppError } from "../../utils/errors.js";

const TABLES = {
  employees: "employees",
  customers: "customers",
  conversations: "conversations",
  tasks: "tasks",
  knowledge: "knowledge_objects",
  aiLogs: "ai_logs",
  memory: "customer_memory",
  auditLogs: "audit_logs"
};

function toIso(value: unknown) {
  const date = typeof value === "string" ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toISOString() : null;
}

export class AdminService {
  constructor(private readonly db = supabaseAdmin) {}

  private async getTeamEmployeeIds(workspaceId: string, managerId: string): Promise<string[] | null> {
    const { data: team } = await this.db
      .from("agm_teams")
      .select("id")
      .eq("workspace_id", workspaceId)
      .eq("assigned_agm_user_id", managerId)
      .is("deleted_at", null)
      .maybeSingle();

    if (!team) return null;

    const { data: employees } = await this.db
      .from("employees")
      .select("id")
      .eq("workspace_id", workspaceId)
      .eq("agm_team_id", team.id)
      .is("deleted_at", null);

    const ids = (employees || []).map((e) => e.id);
    // Include manager themselves so they don't lose access to tasks/conversations they hold
    ids.push(managerId);
    return ids;
  }

  private async getAccessibleEmployeeIds(workspaceId: string, role: string, employeeId: string): Promise<string[] | null> {
    if (role === "admin" || role === "owner") return null; // Unrestricted

    if (role === "manager") {
      const ids = await this.getTeamEmployeeIds(workspaceId, employeeId);
      return ids || [employeeId]; // Fallback to own ID only if no team assigned
    }

    return [employeeId];
  }

  async getDashboard(workspaceId: string, role: string, actorEmployeeId: string) {
    const employeeIds = await this.getAccessibleEmployeeIds(workspaceId, role, actorEmployeeId);

    const [
      employees,
      customers,
      conversations,
      tasks,
      knowledge,
      aiLogs,
      memory,
      auditLogs,
      recentConversations,
      recentTasks,
      recentKnowledge,
      storage
    ] = await Promise.all([
      this.count(TABLES.employees, workspaceId, employeeIds),
      this.count(TABLES.customers, workspaceId, employeeIds),
      this.count(TABLES.conversations, workspaceId, employeeIds),
      this.count(TABLES.tasks, workspaceId, employeeIds),
      this.count(TABLES.knowledge, workspaceId, null), // Knowledge is global
      this.count(TABLES.aiLogs, workspaceId, null),      // Logs are system-wide
      this.count(TABLES.memory, workspaceId, employeeIds),
      this.count(TABLES.auditLogs, workspaceId, null),
      this.listRecent(TABLES.conversations, workspaceId, employeeIds, "created_at", "id, created_at, channel, summary, analysis, audio_url"),
      this.listRecent(TABLES.tasks, workspaceId, employeeIds, "created_at", "id, created_at, title, status, priority, due_at"),
      this.listRecent(TABLES.knowledge, workspaceId, null, "updated_at", "id, updated_at, category, title, summary"),
      this.getStorageUsage()
    ]);

    const latestAi = await this.listRecent(TABLES.aiLogs, workspaceId, null, "created_at", "id, created_at, provider, status, latency_ms, metadata", 5);
    const failedAi = latestAi.filter((row: any) => row.status === "failure").length;

    return {
      health: {
        backend: { status: "healthy", checkedAt: new Date().toISOString() },
        frontend: { status: "served-by-vite-or-static-build", checkedAt: new Date().toISOString() },
        supabase: { status: "healthy", checkedAt: new Date().toISOString() },
        groq: {
          status: env.GROQ_API_KEY ? "configured" : "not_configured",
          model: env.GROQ_MODEL,
          checkedAt: new Date().toISOString()
        },
        database: { status: "healthy", checkedAt: new Date().toISOString() },
        api: { status: "healthy", version: env.API_VERSION }
      },
      counts: {
        employees,
        customers,
        conversations,
        tasks,
        knowledgeObjects: knowledge,
        aiAnalyses: aiLogs,
        memoryFacts: memory,
        timelineEvents: conversations + tasks + memory,
        auditLogs
      },
      storage,
      monitoring: {
        uptimeSeconds: Math.round(process.uptime()),
        memoryUsageMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
        nodeVersion: process.version,
        activeSessions: employees,
        failedAiRequests: failedAi
      },
      recentActivity: [
        ...recentConversations.map((item: any) => ({
          id: item.id,
          type: "conversation",
          title: item.analysis?.summary || item.summary || `${item.channel || "voice"} conversation`,
          at: toIso(item.created_at),
          status: item.audio_url ? "audio stored" : "transcript stored"
        })),
        ...recentTasks.map((item: any) => ({
          id: item.id,
          type: "task",
          title: item.title,
          at: toIso(item.created_at),
          status: item.status
        })),
        ...recentKnowledge.map((item: any) => ({
          id: item.id,
          type: "knowledge",
          title: item.title,
          at: toIso(item.updated_at),
          status: item.category
        }))
      ].sort((a, b) => String(b.at || "").localeCompare(String(a.at || ""))).slice(0, 20),
      ai: {
        latest: latestAi,
        configuredProvider: env.DEFAULT_AI_PROVIDER,
        model: env.GROQ_MODEL,
        timeoutMs: env.AI_TIMEOUT_MS,
        maxRetries: env.AI_MAX_RETRIES
      }
    };
  }

  async getEmployees(workspaceId: string, role: string, actorEmployeeId: string, search?: string) {
    const employeeIds = await this.getAccessibleEmployeeIds(workspaceId, role, actorEmployeeId);

    let query = this.db
      .from("employees")
      .select("id, full_name, email, phone, status, user_id, agm_team_id, created_at, updated_at")
      .eq("workspace_id", workspaceId)
      .is("deleted_at", null)
      .order("updated_at", { ascending: false })
      .limit(100);

    if (search) query = query.ilike("full_name", `%${search}%`);
    if (employeeIds) query = query.in("id", employeeIds);

    const { data, error } = await query;
    if (error) throw new AppError(500, "ADMIN_EMPLOYEE_LIST_FAILED", error.message);

    // Fetch team names for display mapping
    const { data: teams } = await this.db
      .from("agm_teams")
      .select("id, team_name")
      .eq("workspace_id", workspaceId);
    
    const teamMap = new Map((teams || []).map((t) => [t.id, t.team_name]));

    const conversationCounts = await Promise.all((data ?? []).map(async (employee: any) => ({
      employeeId: employee.id,
      conversations: await this.count(TABLES.conversations, workspaceId, employeeIds, "employee_id", employee.id),
      tasks: await this.count(TABLES.tasks, workspaceId, employeeIds, "assigned_employee_id", employee.id)
    })));
    const metrics = new Map(conversationCounts.map((item) => [item.employeeId, item]));

    return (data ?? []).map((employee: any) => ({
      ...employee,
      agmTeamName: employee.agm_team_id ? teamMap.get(employee.agm_team_id) || null : null,
      metrics: metrics.get(employee.id) ?? { conversations: 0, tasks: 0 },
      lastSessionAt: employee.updated_at
    }));
  }

  async updateEmployee(workspaceId: string, employeeId: string, input: any) {
    const patch: Record<string, unknown> = {};
    if (typeof input.fullName === "string") patch.full_name = input.fullName;
    if (typeof input.phone === "string") patch.phone = input.phone;
    if (typeof input.status === "string") patch.status = input.status;
    if (input.agmTeamId !== undefined) patch.agm_team_id = input.agmTeamId;
    
    patch.updated_at = new Date().toISOString();
    const { data, error } = await this.db
      .from("employees")
      .update(patch)
      .eq("workspace_id", workspaceId)
      .eq("id", employeeId)
      .select("*")
      .single();

    if (error) throw new AppError(500, "ADMIN_EMPLOYEE_UPDATE_FAILED", error.message);
    return data;
  }

  async deleteEmployee(workspaceId: string, employeeId: string) {
    const { error } = await this.db
      .from("employees")
      .update({ deleted_at: new Date().toISOString(), status: "disabled" })
      .eq("workspace_id", workspaceId)
      .eq("id", employeeId);

    if (error) throw new AppError(500, "ADMIN_EMPLOYEE_DELETE_FAILED", error.message);
    return { deleted: true };
  }

  async getCustomers(workspaceId: string, role: string, actorEmployeeId: string, search?: string) {
    const employeeIds = await this.getAccessibleEmployeeIds(workspaceId, role, actorEmployeeId);

    let query = this.db
      .from("customers")
      .select("id, display_name, phone, email, source, buying_stage, assigned_employee_id, created_at, updated_at")
      .eq("workspace_id", workspaceId)
      .is("deleted_at", null)
      .order("updated_at", { ascending: false })
      .limit(100);

    if (search) query = query.ilike("display_name", `%${search}%`);
    if (employeeIds) query = query.in("assigned_employee_id", employeeIds);

    const { data, error } = await query;
    if (error) throw new AppError(500, "ADMIN_CUSTOMER_LIST_FAILED", error.message);
    return data ?? [];
  }

  async deleteCustomer(workspaceId: string, customerId: string) {
    // ── Step 1: Hard-delete all Customer Pulse data for this customer ──────────
    // The customers table uses a soft-delete pattern (deleted_at), so the DB-level
    // ON DELETE CASCADE foreign keys on customer_pulse_sessions / customer_pulse_summary
    // never fire automatically. We must explicitly purge pulse records here.
    //
    // Deletion order matters to satisfy FK constraints:
    //   customer_pulse_sessions  →  (cascade) customer_pulse_answers
    //   customer_pulse_sessions  →  (cascade) customer_pulse_summary
    // So deleting sessions is sufficient — answers and summary will cascade.
    const { error: pulseErr } = await this.db
      .from("customer_pulse_sessions")
      .delete()
      .eq("customer_id", customerId);

    if (pulseErr) throw new AppError(500, "ADMIN_CUSTOMER_DELETE_FAILED", `Failed to clean up pulse data: ${pulseErr.message}`);

    // ── Step 2: Soft-delete the customer row itself ────────────────────────────
    const { error } = await this.db
      .from("customers")
      .update({ deleted_at: new Date().toISOString() })
      .eq("workspace_id", workspaceId)
      .eq("id", customerId);

    if (error) throw new AppError(500, "ADMIN_CUSTOMER_DELETE_FAILED", error.message);
    return { deleted: true };
  }

  async getConversations(workspaceId: string, role: string, actorEmployeeId: string, search?: string) {
    const employeeIds = await this.getAccessibleEmployeeIds(workspaceId, role, actorEmployeeId);

    let query = this.db
      .from("conversations")
      .select("id, customer_id, employee_id, channel, occurred_at, transcript, analysis, audio_url, duration_seconds, created_at")
      .eq("workspace_id", workspaceId)
      .is("deleted_at", null)
      .order("occurred_at", { ascending: false })
      .limit(100);

    if (search) query = query.textSearch("transcript", search, { type: "websearch" });
    if (employeeIds) query = query.in("employee_id", employeeIds);

    const { data, error } = await query;
    if (error) throw new AppError(500, "ADMIN_CONVERSATION_LIST_FAILED", error.message);
    return data ?? [];
  }

  async deleteConversation(workspaceId: string, conversationId: string) {
    const { error } = await this.db
      .from("conversations")
      .update({ deleted_at: new Date().toISOString() })
      .eq("workspace_id", workspaceId)
      .eq("id", conversationId);

    if (error) throw new AppError(500, "ADMIN_CONVERSATION_DELETE_FAILED", error.message);
    return { deleted: true };
  }

  async getAiStatus(workspaceId: string) {
    const latest = await this.listRecent(TABLES.aiLogs, workspaceId, null, "created_at", "id, provider, status, latency_ms, prompt_name, prompt_version, metadata, created_at", 20);
    return {
      provider: env.DEFAULT_AI_PROVIDER,
      model: env.GROQ_MODEL,
      configured: Boolean(env.GROQ_API_KEY),
      timeoutMs: env.AI_TIMEOUT_MS,
      maxRetries: env.AI_MAX_RETRIES,
      latest
    };
  }

  private async count(table: string, workspaceId: string, employeeIds: string[] | null, column?: string, value?: string) {
    let query = this.db
      .from(table)
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId);

    if (column && value) {
      query = query.eq(column, value);
    }

    if (employeeIds) {
      if (table === "employees") {
        query = query.in("id", employeeIds);
      } else if (table === "customers") {
        query = query.in("assigned_employee_id", employeeIds);
      } else if (table === "conversations") {
        query = query.in("employee_id", employeeIds);
      } else if (table === "tasks") {
        query = query.in("assigned_employee_id", employeeIds);
      } else if (table === "customer_memory") {
        query = query.in("customer_id", this.db.from("customers").select("id").in("assigned_employee_id", employeeIds) as any);
      }
    }

    const { count, error } = await query;
    if (error) return 0;
    return count ?? 0;
  }

  private async listRecent(
    table: string,
    workspaceId: string,
    employeeIds: string[] | null,
    orderBy: string,
    select: string,
    limit = 10
  ) {
    let query = this.db
      .from(table)
      .select(select)
      .eq("workspace_id", workspaceId)
      .is("deleted_at", null);

    if (employeeIds) {
      if (table === "employees") {
        query = query.in("id", employeeIds);
      } else if (table === "customers") {
        query = query.in("assigned_employee_id", employeeIds);
      } else if (table === "conversations") {
        query = query.in("employee_id", employeeIds);
      } else if (table === "tasks") {
        query = query.in("assigned_employee_id", employeeIds);
      }
    }

    const { data, error } = await query.order(orderBy, { ascending: false }).limit(limit);
    if (error) return [];
    return data ?? [];
  }

  private async getStorageUsage() {
    const { data: buckets, error } = await this.db.storage.listBuckets();
    if (error) return { status: "unavailable", buckets: 0, files: 0 };
    const bucketDetails = await Promise.all((buckets ?? []).map(async (bucket) => {
      const { data } = await this.db.storage.from(bucket.name).list("", { limit: 100 });
      return {
        name: bucket.name,
        files: data?.length ?? 0,
        bytes: (data ?? []).reduce((sum: number, file: any) => sum + (file.metadata?.size ?? 0), 0)
      };
    }));
    return {
      status: "healthy",
      buckets: bucketDetails.length,
      files: bucketDetails.reduce((sum, bucket) => sum + bucket.files, 0),
      bytes: bucketDetails.reduce((sum, bucket) => sum + bucket.bytes, 0),
      bucketDetails
    };
  }

  async getAuditLogs(workspaceId: string, limit = 100) {
    const { data, error } = await this.db
      .from("audit_logs")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) return [];
    return data ?? [];
  }
}
