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

  async list(workspaceId: string, query: ConversationListQuery & { employeeId?: string }) {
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
