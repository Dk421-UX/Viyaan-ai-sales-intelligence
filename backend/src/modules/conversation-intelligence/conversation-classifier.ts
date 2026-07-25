import type {
  BuyingStage,
  ConversationIntent,
  ConversationObjection,
  ConversationOpportunity,
  SentimentLabel
} from "./conversation-intelligence.types.js";

export class ConversationClassifier {
  detectIntent(text: string): ConversationIntent {
    const lower = text.toLowerCase();
    if (this.hasAny(lower, ["site visit", "visit", "paakalaam", "come and see", "site ku"])) return "site_visit";
    if (this.hasAny(lower, ["book", "advance", "token", "confirm"])) return "booking_signal";
    if (this.hasAny(lower, ["follow up", "call tomorrow", "remind", "next week"])) return "follow_up";
    if (this.hasAny(lower, ["price", "cost", "rate", "budget", "emi", "₹", "lakh", "crore"])) return "pricing_inquiry";
    if (this.hasAny(lower, ["brochure", "floor plan", "master plan", "document"])) return "document_request";
    if (this.hasAny(lower, ["project", "villa", "plot", "apartment", "flat"])) return "project_inquiry";
    if (this.hasAny(lower, ["too costly", "expensive", "distance", "far", "legal", "delay"])) return "objection";
    return "unknown";
  }

  detectBuyingStage(text: string): BuyingStage {
    const lower = text.toLowerCase();
    if (this.hasAny(lower, ["book", "booking", "token paid", "ready to book"])) return "Booking Ready";
    if (this.hasAny(lower, ["discount", "negotiate", "final price", "offer"])) return "Negotiating";
    if (this.hasAny(lower, ["visited site", "site visit completed", "came to site"])) return "Site Visit Completed";
    if (this.hasAny(lower, ["site visit", "visit planned", "advance", "available units"])) return "Site Visit Planned";
    if (this.hasAny(lower, ["compare", "shortlist", "family", "loan"])) return "Comparing";
    if (this.hasAny(lower, ["interested", "details", "send brochure"])) return "Interested";
    return "Exploring";
  }

  detectSentiment(text: string): SentimentLabel {
    const lower = text.toLowerCase();
    const positive = this.hasAny(lower, ["good", "interested", "like", "super", "nice", "ok", "seri", "confirm"]);
    const negative = this.hasAny(lower, ["bad", "costly", "expensive", "far", "delay", "problem", "illa"]);
    if (positive && negative) return "mixed";
    if (positive) return "positive";
    if (negative) return "negative";
    return "neutral";
  }

  detectObjections(text: string): ConversationObjection[] {
    const lower = text.toLowerCase();
    const objections: ConversationObjection[] = [];
    if (this.hasAny(lower, ["costly", "expensive", "budget", "price high"])) objections.push({ type: "price", text: "Pricing concern detected", confidence: 0.74 });
    if (this.hasAny(lower, ["far", "distance", "traffic"])) objections.push({ type: "location", text: "Location concern detected", confidence: 0.7 });
    if (this.hasAny(lower, ["delay", "handover", "construction"])) objections.push({ type: "timeline", text: "Timeline concern detected", confidence: 0.68 });
    if (this.hasAny(lower, ["legal", "approval", "rera", "documents"])) objections.push({ type: "legal", text: "Legal/document concern detected", confidence: 0.72 });
    return objections;
  }

  detectOpportunities(text: string): ConversationOpportunity[] {
    const lower = text.toLowerCase();
    const opportunities: ConversationOpportunity[] = [];
    if (this.hasAny(lower, ["visit", "site"])) opportunities.push({ type: "site_visit", title: "Schedule site visit", confidence: 0.76 });
    if (this.hasAny(lower, ["brochure", "floor plan", "master plan"])) opportunities.push({ type: "document_send", title: "Send official project documents", confidence: 0.73 });
    if (this.hasAny(lower, ["book", "advance", "token"])) opportunities.push({ type: "booking", title: "Move customer toward booking", confidence: 0.8 });
    if (this.hasAny(lower, ["call tomorrow", "next week", "follow up"])) opportunities.push({ type: "follow_up", title: "Create follow-up reminder", confidence: 0.78 });
    return opportunities;
  }

  private hasAny(text: string, tokens: string[]): boolean {
    return tokens.some((token) => text.includes(token));
  }
}
