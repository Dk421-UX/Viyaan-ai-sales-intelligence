import { SupabaseRepository } from "../../repositories/supabase-repository.js";
import type { KnowledgeApprovalInput, KnowledgeDocumentCreateInput, KnowledgeListQuery } from "./knowledge.validators.js";

function categoryForSource(sourceType: KnowledgeDocumentCreateInput["sourceType"]) {
  if (sourceType === "employee_learning") return "conversation_learning_pending";
  if (sourceType === "website") return "website";
  return "document";
}

function approvalStatusForCategory(category: string) {
  if (category === "conversation_learning_pending") return "pending";
  if (category === "conversation_learning_rejected") return "rejected";
  return "approved";
}

export class KnowledgeRepository extends SupabaseRepository {
  async createDocument(workspaceId: string, input: KnowledgeDocumentCreateInput) {
    const now = new Date().toISOString();
    const category = categoryForSource(input.sourceType);
    const { data, error } = await this.db
      .from("knowledge_objects")
      .insert({
        workspace_id: workspaceId,
        category,
        title: input.title,
        summary: input.content.slice(0, 200),
        content: input.content,
        keywords: input.tags || [],
        tags: input.tags || [],
        entities: {
          ...(input.projectId ? { projectId: input.projectId } : {}),
          sourceType: input.sourceType,
          approvalStatus: approvalStatusForCategory(category)
        },
        source_url: `repo://manual/documents/${Date.now()}`,
        language: "en",
        version: 1,
        confidence: 1.0,
        last_updated: now,
        relationships: []
      })
      .select("*")
      .single();
    this.ensureNoError(error);
    return data;
  }

  async list(workspaceId: string, query: KnowledgeListQuery) {
    let builder = this.db
      .from("knowledge_objects")
      .select("id, category, title, summary, content, source_url, tags, entities, created_at, updated_at")
      .eq("workspace_id", workspaceId)
      .is("deleted_at", null)
      .order("updated_at", { ascending: false })
      .limit(query.pageSize);

    if (query.status === "pending") builder = builder.eq("category", "conversation_learning_pending");
    if (query.status === "rejected") builder = builder.eq("category", "conversation_learning_rejected");
    if (query.search) {
      builder = builder.textSearch("search_vector", query.search, { type: "websearch" });
    }

    const { data, error } = await builder;
    this.ensureNoError(error);
    const rows = data ?? [];
    if (query.status === "approved") return rows.filter((doc) => this.isSharedDocument(doc));
    return rows;
  }

  async search(workspaceId: string, search: string) {
    const { data, error } = await this.db
      .from("knowledge_objects")
      .select("id, category, title, summary, content, source_url")
      .eq("workspace_id", workspaceId)
      .is("deleted_at", null)
      .textSearch("search_vector", search, { type: "websearch" })
      .limit(10);
    this.ensureNoError(error);
    return (data ?? []).filter((doc) => this.isSharedDocument(doc));
  }

  async searchSemantic(
    workspaceId: string,
    embedding: number[],
    threshold = 0.5,
    limit = 10,
    category?: string
  ) {
    const { data, error } = await this.db.rpc("match_knowledge_objects", {
      query_embedding: embedding,
      match_threshold: threshold,
      match_count: limit,
      filter_workspace_id: workspaceId,
      filter_category: category ?? null
    });
    this.ensureNoError(error);
    return data ?? [];
  }

  async searchKeywords(workspaceId: string, query: string, limit = 10) {
    const { data, error } = await this.db
      .from("knowledge_objects")
      .select("id, category, title, summary, content, source_url")
      .eq("workspace_id", workspaceId)
      .is("deleted_at", null)
      .textSearch("search_vector", query, { type: "websearch" })
      .limit(limit);
    this.ensureNoError(error);
    return (data ?? []).filter((doc) => this.isSharedDocument(doc));
  }

  async updateEmbedding(id: string, embedding: number[]) {
    const { error } = await this.db
      .from("knowledge_objects")
      .update({ embedding })
      .eq("id", id);
    this.ensureNoError(error);
  }

  async updateApproval(workspaceId: string, id: string, input: KnowledgeApprovalInput) {
    const category = input.status === "approved" ? "conversation_learning" : "conversation_learning_rejected";
    const { data, error } = await this.db
      .from("knowledge_objects")
      .update({
        category,
        entities: {
          sourceType: "employee_learning",
          approvalStatus: input.status
        },
        updated_at: new Date().toISOString()
      })
      .eq("workspace_id", workspaceId)
      .eq("id", id)
      .select("id, category, title, summary, content, source_url, tags, entities, created_at, updated_at")
      .single();
    this.ensureNoError(error);
    return data;
  }

  async softDelete(workspaceId: string, id: string) {
    const { error } = await this.db
      .from("knowledge_objects")
      .update({ deleted_at: new Date().toISOString() })
      .eq("workspace_id", workspaceId)
      .eq("id", id);
    this.ensureNoError(error);
  }

  private isSharedDocument(doc: { category: string; title?: string }) {
    if (doc.category === "conversation_learning_pending" || doc.category === "conversation_learning_rejected") return false;
    if (doc.title?.startsWith("Conversation Learning -") && doc.category !== "conversation_learning") return false;
    return true;
  }
}
