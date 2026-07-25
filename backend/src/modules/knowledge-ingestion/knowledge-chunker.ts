export interface KnowledgeChunk {
  index: number;
  content: string;
}

export class KnowledgeChunker {
  constructor(private readonly maxChars = 1_400, private readonly overlapChars = 160) {}

  chunk(content: string): KnowledgeChunk[] {
    const clean = content.trim();
    if (!clean) return [];
    const chunks: KnowledgeChunk[] = [];
    let start = 0;
    while (start < clean.length) {
      const end = Math.min(clean.length, start + this.maxChars);
      chunks.push({ index: chunks.length, content: clean.slice(start, end).trim() });
      if (end === clean.length) break;
      start = Math.max(0, end - this.overlapChars);
    }
    return chunks;
  }
}
