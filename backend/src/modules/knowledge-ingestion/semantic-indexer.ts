import type { KnowledgeObject } from "./knowledge-object.types.js";

export interface SemanticIndexer {
  index(objects: KnowledgeObject[]): Promise<void>;
}

export class NoopSemanticIndexer implements SemanticIndexer {
  async index(_objects: KnowledgeObject[]): Promise<void> {
    return Promise.resolve();
  }
}

