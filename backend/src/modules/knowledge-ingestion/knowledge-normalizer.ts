import { randomUUID } from "node:crypto";
import type { KnowledgeCategory, KnowledgeObject } from "./knowledge-object.types.js";

export class KnowledgeNormalizer {
  normalize(input: {
    workspaceId: string;
    category: KnowledgeCategory;
    title: string;
    content: string;
    summary?: string;
    keywords: string[];
    tags: string[];
    sourceUrl: string;
    language: string;
    lastUpdated: string;
  }): KnowledgeObject {
    const tokens = this.tokens(`${input.title} ${input.content}`);
    return {
      id: randomUUID(),
      workspaceId: input.workspaceId,
      category: input.category,
      title: input.title,
      summary: input.summary || this.summary(input.content),
      content: input.content,
      keywords: [...new Set([...input.keywords, ...tokens.slice(0, 20)])],
      tags: input.tags,
      entities: this.extractEntities(input.content),
      sourceUrl: input.sourceUrl,
      language: input.language,
      version: 1,
      confidence: 0.82,
      lastUpdated: input.lastUpdated,
      relationships: [],
      searchTokens: tokens
    };
  }

  private summary(content: string): string {
    return content.length <= 260 ? content : `${content.slice(0, 260).trim()}...`;
  }

  private tokens(text: string): string[] {
    return [...new Set(text.toLowerCase().match(/[a-z0-9₹]+/g) ?? [])].filter((token) => token.length > 2);
  }

  private extractEntities(content: string): Record<string, string[]> {
    const phones = content.match(/(?:\+?91[\s-]?)?[6-9]\d{9}\b/g) ?? [];
    const emails = content.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) ?? [];
    return { phones: [...new Set(phones)], emails: [...new Set(emails)] };
  }
}
