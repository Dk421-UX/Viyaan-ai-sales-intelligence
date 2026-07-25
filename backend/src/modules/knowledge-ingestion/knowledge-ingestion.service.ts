import { HtmlCleaner } from "./html-cleaner.js";
import { KnowledgeChunker } from "./knowledge-chunker.js";
import { KnowledgeClassifier } from "./knowledge-classifier.js";
import { KnowledgeIngestionRepository } from "./knowledge-ingestion.repository.js";
import { KnowledgeNormalizer } from "./knowledge-normalizer.js";
import { MetadataExtractor } from "./metadata-extractor.js";
import { NoopSemanticIndexer, type SemanticIndexer } from "./semantic-indexer.js";
import { WebsiteCrawler } from "./website-crawler.js";

export interface WebsiteIngestionInput {
  workspaceId: string;
  rootUrl: string;
  maxPages?: number;
  dryRun?: boolean;
}

export class KnowledgeIngestionService {
  constructor(
    private readonly crawler = new WebsiteCrawler(),
    private readonly cleaner = new HtmlCleaner(),
    private readonly metadataExtractor = new MetadataExtractor(),
    private readonly classifier = new KnowledgeClassifier(),
    private readonly chunker = new KnowledgeChunker(),
    private readonly normalizer = new KnowledgeNormalizer(),
    private readonly repository = new KnowledgeIngestionRepository(),
    private readonly semanticIndexer: SemanticIndexer = new NoopSemanticIndexer()
  ) {}

  async ingestWebsite(input: WebsiteIngestionInput) {
    const pages = await this.crawler.crawl({ rootUrl: input.rootUrl, maxPages: input.maxPages ?? 30 });
    const objects = pages.flatMap((page) => {
      const content = this.cleaner.clean(page.html);
      const metadata = this.metadataExtractor.extract(page);
      const category = this.classifier.classify(metadata.title, content);
      return this.chunker.chunk(content).map((chunk) =>
        this.normalizer.normalize({
          workspaceId: input.workspaceId,
          category,
          title: `${metadata.title} - Part ${chunk.index + 1}`,
          summary: metadata.description,
          content: chunk.content,
          keywords: metadata.keywords,
          tags: [category],
          sourceUrl: page.url,
          language: metadata.language,
          lastUpdated: metadata.lastUpdated
        })
      );
    });

    const uniqueObjects = this.dedupe(objects);
    if (!input.dryRun) {
      await this.repository.store(uniqueObjects);
      await this.semanticIndexer.index(uniqueObjects);
    }
    return { pagesCrawled: pages.length, objects: uniqueObjects };
  }

  private dedupe<T extends { sourceUrl: string; title: string; content: string }>(objects: T[]): T[] {
    const seen = new Set<string>();
    return objects.filter((object) => {
      const key = `${object.sourceUrl}:${object.title}:${object.content.slice(0, 120)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
}
