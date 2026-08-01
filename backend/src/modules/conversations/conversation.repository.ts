import { SupabaseRepository } from "../../repositories/supabase-repository.js";
import type { ConversationIngestInput, ConversationListQuery } from "./conversation.validators.js";
import { toRange } from "../../utils/pagination.js";

export class ConversationRepository extends SupabaseRepository {
  async create(workspaceId: string, employeeId: string, input: ConversationIngestInput) {
    const { data, error } = await this.db
      .from("conversations")
      .insert({
        workspace_id: workspaceId,
        customer_id: input.customerId ?? null,
        employee_id: employeeId,
        channel: input.channel,
        occurred_at: input.occurredAt ?? new Date().toISOString(),
        transcript: input.transcript,
        audio_url: input.audioUrl ?? null,
        duration_seconds: input.durationSeconds ?? null,
        metadata: input.metadata ?? {}
      })
      .select("*")
      .single();
    this.ensureNoError(error);
    return data;
  }

  async list(workspaceId: string, query: ConversationListQuery & { employeeId?: string; agmTeamId?: string }) {
    const { from, to } = toRange(query);
    let builder = this.db
      .from("conversations")
      .select("id, channel, occurred_at, transcript, summary, analysis, audio_url, duration_seconds, customer_id, employee_id, created_at", { count: "exact" })
      .eq("workspace_id", workspaceId)
      .is("deleted_at", null)
      .order("occurred_at", { ascending: false })
      .range(from, to);

    if (query.customerId) {
      builder = builder.eq("customer_id", query.customerId);
    }
    if (query.employeeId) {
      builder = builder.eq("employee_id", query.employeeId);
    }

    if (query.agmTeamId) {
      const { data: employees } = await this.db
        .from("employees")
        .select("id")
        .eq("workspace_id", workspaceId)
        .eq("agm_team_id", query.agmTeamId)
        .is("deleted_at", null);
      const employeeIds = (employees || []).map((e) => e.id);
      
      const { data: team } = await this.db
        .from("agm_teams")
        .select("assigned_agm_user_id")
        .eq("workspace_id", workspaceId)
        .eq("id", query.agmTeamId)
        .is("deleted_at", null)
        .maybeSingle();
      if (team?.assigned_agm_user_id) {
        employeeIds.push(team.assigned_agm_user_id);
      }

      if (employeeIds.length > 0) {
        builder = builder.in("employee_id", employeeIds);
      } else {
        builder = builder.eq("employee_id", "00000000-0000-0000-0000-000000000000");
      }
    }

    const { data, error, count } = await builder;
    this.ensureNoError(error);
    return { items: data ?? [], total: count ?? 0 };
  }

  async attachAnalysis(conversationId: string, analysis: Record<string, unknown>) {
    const { data, error } = await this.db
      .from("conversations")
      .update({ analysis })
      .eq("id", conversationId)
      .select("*")
      .single();
    this.ensureNoError(error);
    return data;
  }
}
