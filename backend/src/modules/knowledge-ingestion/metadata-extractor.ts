import * as cheerio from "cheerio";
import type { CrawledPage } from "./knowledge-object.types.js";

export interface ExtractedMetadata {
  title: string;
  description: string;
  keywords: string[];
  language: string;
  lastUpdated: string;
}

export class MetadataExtractor {
  extract(page: CrawledPage): ExtractedMetadata {
    const $ = cheerio.load(page.html);
    const title = ($("meta[property='og:title']").attr("content") || page.title).trim();
    const description = ($("meta[name='description']").attr("content") || $("meta[property='og:description']").attr("content") || "").trim();
    const keywords = ($("meta[name='keywords']").attr("content") || "")
      .split(",")
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean);
    const language = $("html").attr("lang") || "unknown";
    const lastUpdated = $("meta[property='article:modified_time']").attr("content") || page.fetchedAt;
    return { title, description, keywords, language, lastUpdated };
  }
}
