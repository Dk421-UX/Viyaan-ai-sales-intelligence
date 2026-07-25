import * as cheerio from "cheerio";
import robotsParserModule from "robots-parser";
import type { CrawledPage } from "./knowledge-object.types.js";

export interface CrawlOptions {
  rootUrl: string;
  maxPages: number;
  userAgent?: string;
}

export class WebsiteCrawler {
  async crawl(options: CrawlOptions): Promise<CrawledPage[]> {
    const root = new URL(options.rootUrl);
    const userAgent = options.userAgent ?? "ViyaanAIKnowledgeCrawler/1.0";
    const robots = await this.loadRobots(root, userAgent);
    const queue = [root.href];
    const visited = new Set<string>();
    const pages: CrawledPage[] = [];

    while (queue.length > 0 && pages.length < options.maxPages) {
      const url = queue.shift();
      if (!url || visited.has(url)) continue;
      visited.add(url);
      if (!this.sameOrigin(root, url) || !robots.isAllowed(url, userAgent)) continue;

      // Polite crawler delay
      await new Promise((resolve) => setTimeout(resolve, 250));

      const page = await this.fetchPage(url);
      if (!page) continue;
      pages.push(page);
      for (const link of page.links) {
        if (!visited.has(link) && this.sameOrigin(root, link)) queue.push(link);
      }
    }

    return pages;
  }

  private async loadRobots(root: URL, userAgent: string) {
    const robotsUrl = new URL("/robots.txt", root);
    try {
      const response = await fetch(robotsUrl);
      const body = response.ok ? await response.text() : "";
      return this.parseRobots(robotsUrl.href, body);
    } catch {
      return this.parseRobots(robotsUrl.href, `User-agent: ${userAgent}\nAllow: /`);
    }
  }

  private parseRobots(url: string, body: string) {
    const parser = robotsParserModule as unknown as (url: string, body: string) => { isAllowed(url: string, userAgent?: string): boolean | undefined };
    return parser(url, body);
  }

  private async fetchPage(url: string): Promise<CrawledPage | null> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000); // 10s timeout
    try {
      const response = await fetch(url, { 
        headers: { accept: "text/html" },
        signal: controller.signal
      });
      const contentType = response.headers.get("content-type") ?? "";
      if (!response.ok || !contentType.includes("text/html")) return null;
      const html = await response.text();
      const $ = cheerio.load(html);
      $("script, style, noscript, svg, iframe, form").remove();
      const title = ($("title").first().text() || $("h1").first().text() || url).trim();
      const text = $("body").text().replace(/\s+/g, " ").trim();
      const links = $("a[href]")
        .map((_index, el) => $(el).attr("href"))
        .get()
        .map((href) => this.safeUrl(href, url))
        .filter((href): href is string => Boolean(href));
      return { url, title, html, text, links, fetchedAt: new Date().toISOString() };
    } catch (err) {
      console.warn(`Timeout or download failure for URL ${url}:`, err);
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }

  private safeUrl(href: string | undefined, base: string): string | null {
    if (!href || href.startsWith("mailto:") || href.startsWith("tel:") || href.startsWith("#")) return null;
    try {
      const url = new URL(href, base);
      url.hash = "";
      return url.href;
    } catch {
      return null;
    }
  }

  private sameOrigin(root: URL, url: string): boolean {
    return new URL(url).origin === root.origin;
  }
}
