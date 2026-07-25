import { SupabaseRepository } from "../../repositories/supabase-repository.js";

export class AiLogRepository extends SupabaseRepository {
  async record(input: {
    workspaceId: string;
    provider: string;
    promptName: string;
    promptVersion: string;
    latencyMs: number;
    status: "success" | "failure";
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    const { error } = await this.db.from("ai_logs").insert({
      workspace_id: input.workspaceId,
      provider: input.provider,
      prompt_name: input.promptName,
      prompt_version: input.promptVersion,
      latency_ms: input.latencyMs,
      status: input.status,
      metadata: input.metadata ?? {}
    });
    this.ensureNoError(error);
  }
}
