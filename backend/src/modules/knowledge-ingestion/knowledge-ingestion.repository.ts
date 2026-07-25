import { SupabaseRepository } from "../../repositories/supabase-repository.js";
import type { KnowledgeObject } from "./knowledge-object.types.js";

export class KnowledgeIngestionRepository extends SupabaseRepository {
  async store(objects: KnowledgeObject[]): Promise<void> {
    if (objects.length === 0) return;
    const { error } = await this.db.from("knowledge_objects").upsert(
      objects.map((item) => ({
        id: item.id,
        workspace_id: item.workspaceId,
        category: item.category,
        title: item.title,
        summary: item.summary,
        content: item.content,
        keywords: item.keywords,
        tags: item.tags,
        entities: item.entities,
        source_url: item.sourceUrl,
        language: item.language,
        version: item.version,
        confidence: item.confidence,
        last_updated: item.lastUpdated,
        relationships: item.relationships,
        search_tokens: item.searchTokens
      })),
      { onConflict: "workspace_id,source_url,title,version" }
    );
    this.ensureNoError(error);
  }
}
