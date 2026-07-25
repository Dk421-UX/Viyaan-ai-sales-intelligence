export type KnowledgeCategory =
  | "company_profile"
  | "vision_mission"
  | "leadership"
  | "project"
  | "amenity"
  | "pricing"
  | "payment_plan"
  | "offer"
  | "location"
  | "construction_update"
  | "faq"
  | "blog"
  | "news"
  | "legal"
  | "policy"
  | "sales_content"
  | "marketing_content"
  | "technical_specification"
  | "contact"
  | "document"
  | "media_asset"
  | "unknown";

export interface KnowledgeObject {
  id: string;
  workspaceId: string;
  category: KnowledgeCategory;
  title: string;
  summary: string;
  content: string;
  keywords: string[];
  tags: string[];
  entities: Record<string, string[]>;
  sourceUrl: string;
  language: string;
  version: number;
  confidence: number;
  lastUpdated: string;
  relationships: Array<{ type: string; target: string }>;
  searchTokens: string[];
}

export interface CrawledPage {
  url: string;
  title: string;
  html: string;
  text: string;
  links: string[];
  fetchedAt: string;
}
