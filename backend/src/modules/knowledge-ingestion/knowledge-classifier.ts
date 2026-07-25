import type { KnowledgeCategory } from "./knowledge-object.types.js";

const categoryTokens: Array<[KnowledgeCategory, string[]]> = [
  ["project", ["project", "villa", "apartment", "plot", "bhk", "residential"]],
  ["pricing", ["price", "pricing", "cost", "emi"]],
  ["payment_plan", ["payment", "loan", "installment"]],
  ["offer", ["offer", "discount"]],
  ["faq", ["faq", "frequently asked"]],
  ["policy", ["privacy policy", "terms and conditions", "terms"]],
  ["legal", ["disclaimer", "rera", "approval", "legal"]],
  ["contact", ["contact", "office", "phone", "sales"]],
  ["blog", ["blog"]],
  ["news", ["news", "award"]],
  ["vision_mission", ["vision", "mission", "promise"]],
  ["company_profile", ["about us", "company", "profile"]],
  ["amenity", ["amenities", "clubhouse", "park", "gym"]],
  ["technical_specification", ["specification", "floor plan", "master plan"]]
];

export class KnowledgeClassifier {
  classify(title: string, content: string): KnowledgeCategory {
    const text = `${title} ${content}`.toLowerCase();
    return categoryTokens.find(([, tokens]) => tokens.some((token) => text.includes(token)))?.[0] ?? "unknown";
  }
}
