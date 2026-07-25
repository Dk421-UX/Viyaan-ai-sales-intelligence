import * as cheerio from "cheerio";

export class HtmlCleaner {
  clean(html: string): string {
    const $ = cheerio.load(html);
    $("script, style, noscript, svg, iframe, form, header, footer, nav").remove();
    const lines = $("body")
      .text()
      .split(/\r?\n| {2,}/)
      .map((line) => line.replace(/\s+/g, " ").trim())
      .filter((line) => line.length > 2);
    return [...new Set(lines)].join("\n");
  }
}
