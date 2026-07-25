import { SupabaseRepository } from "../../repositories/supabase-repository.js";

export interface CustomerMemoryUpdate {
  customerId: string;
  memoryType: string;
  value: unknown;
  confidence: number;
  source: string;
  conversationId?: string;
}

export interface CustomerMemoryRecord {
  id: string;
  workspace_id: string;
  customer_id: string;
  conversation_id: string | null;
  memory_type: string;
  value: unknown;
  confidence: number;
  source: string;
  superseded_by: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export class CustomerMemoryRepository extends SupabaseRepository {
  async append(workspaceId: string, updates: CustomerMemoryUpdate[]): Promise<void> {
    if (updates.length === 0) return;
    const { error } = await this.db.from("customer_memory").insert(
      updates.map((update) => ({
        workspace_id: workspaceId,
        customer_id: update.customerId,
        memory_type: update.memoryType,
        value: update.value,
        confidence: update.confidence,
        source: update.source,
        conversation_id: update.conversationId ?? null
      }))
    );
    this.ensureNoError(error);
  }

  async findActiveByType(workspaceId: string, customerId: string, memoryType: string): Promise<CustomerMemoryRecord[]> {
    const { data, error } = await this.db
      .from("customer_memory")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("customer_id", customerId)
      .eq("memory_type", memoryType)
      .is("superseded_by", null)
      .is("deleted_at", null)
      .order("created_at", { ascending: false });
    this.ensureNoError(error);
    return (data ?? []) as CustomerMemoryRecord[];
  }

  async createVersion(workspaceId: string, update: CustomerMemoryUpdate): Promise<CustomerMemoryRecord> {
    const { data, error } = await this.db
      .from("customer_memory")
      .insert({
        workspace_id: workspaceId,
        customer_id: update.customerId,
        conversation_id: update.conversationId ?? null,
        memory_type: update.memoryType,
        value: update.value,
        confidence: update.confidence,
        source: update.source
      })
      .select("*")
      .single<CustomerMemoryRecord>();
    this.ensureNoError(error);
    return this.requireData(data);
  }

  async supersede(memoryId: string, supersededBy: string): Promise<void> {
    const { error } = await this.db.from("customer_memory").update({ superseded_by: supersededBy }).eq("id", memoryId);
    this.ensureNoError(error);
  }

  async timeline(workspaceId: string, customerId: string): Promise<CustomerMemoryRecord[]> {
    const { data, error } = await this.db
      .from("customer_memory")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("customer_id", customerId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false });
    this.ensureNoError(error);
    return (data ?? []) as CustomerMemoryRecord[];
  }

  async search(workspaceId: string, customerId: string, query: string): Promise<CustomerMemoryRecord[]> {
    const { data, error } = await this.db
      .from("customer_memory")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("customer_id", customerId)
      .is("deleted_at", null)
      .textSearch("search_vector", query, { type: "websearch" })
      .limit(25);
    this.ensureNoError(error);
    return (data ?? []) as CustomerMemoryRecord[];
  }
}
