import { describe, expect, it } from "vitest";
import { ConversationParserService } from "./conversation-parser.service.js";

describe("ConversationParserService", () => {
  const parser = new ConversationParserService();

  it("detects English pricing intent and budget entities", () => {
    const result = parser.parse("Customer wants a 3BHK apartment in Mogappair, budget 90 lakhs, send floor plan tomorrow.");

    expect(result.language).toBe("en");
    expect(result.intent).toBe("pricing_inquiry");
    expect(result.entities.some((entity) => entity.type === "budget")).toBe(true);
    expect(result.entities.some((entity) => entity.type === "location" && entity.value === "mogappair")).toBe(true);
  });

  it("detects Tanglish conversations", () => {
    const result = parser.parse("Budget evlo iruka? site ku tomorrow varalaam, villa details venum.");

    expect(result.language).toBe("tanglish");
    expect(result.intent).toBe("site_visit");
    expect(result.opportunities.some((item) => item.type === "site_visit")).toBe(true);
  });
});
