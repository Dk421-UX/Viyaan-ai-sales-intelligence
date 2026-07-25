import { KnowledgeRepository } from "./knowledge.repository.js";
import type { KnowledgeApprovalInput, KnowledgeDocumentCreateInput, KnowledgeListQuery } from "./knowledge.validators.js";

export class KnowledgeService {
  constructor(private readonly knowledgeRepository = new KnowledgeRepository()) {}

  listDocuments(workspaceId: string, query: KnowledgeListQuery) {
    return this.knowledgeRepository.list(workspaceId, query);
  }

  async createDocument(workspaceId: string, input: KnowledgeDocumentCreateInput) {
    // Insert document into Postgres. Postgres will generate search_vector and keywords indices automatically.
    return this.knowledgeRepository.createDocument(workspaceId, input);
  }

  async searchCompanyKnowledge(workspaceId: string, query: string) {
    // Native Postgres Full-Text Search
    return this.knowledgeRepository.search(workspaceId, query);
  }

  updateApproval(workspaceId: string, id: string, input: KnowledgeApprovalInput) {
    return this.knowledgeRepository.updateApproval(workspaceId, id, input);
  }

  async deleteDocument(workspaceId: string, id: string) {
    await this.knowledgeRepository.softDelete(workspaceId, id);
    return { deleted: true };
  }
}
