import type { ExtractedEntity } from "./conversation-intelligence.types.js";

const phoneRegex = /(?:\+?91[\s-]?)?[6-9]\d{9}\b/g;
const emailRegex = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const budgetRegex = /\b(?:rs\.?|₹|inr)?\s?(\d+(?:\.\d+)?)\s?(lakh|lakhs|lac|l|crore|cr|k|thousand)?\b/gi;
const unitRegex = /\b(?:1|2|3|4|5)\s?(?:bhk|bedroom)|villa|plot|apartment|flat\b/gi;
const dateRegex = /\b(?:today|tomorrow|next\s+(?:week|month|sunday|monday|tuesday|wednesday|thursday|friday|saturday)|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?)\b/gi;

export class EntityExtractor {
  extract(transcript: string): ExtractedEntity[] {
    const entities: ExtractedEntity[] = [];
    this.pushMatches(entities, transcript, phoneRegex, "phone", 0.98);
    this.pushMatches(entities, transcript, emailRegex, "email", 0.98);
    this.pushMatches(entities, transcript, budgetRegex, "budget", 0.8);
    this.pushMatches(entities, transcript, unitRegex, "unit_type", 0.78);
    this.pushMatches(entities, transcript, dateRegex, "date", 0.74);

    const locationHints = ["mogappair", "kilpauk", "kundrathur", "manapakkam", "padappai", "urapakkam", "thiruverkadu", "tiruvallur", "coimbatore", "chennai", "kodaikanal"];
    for (const location of locationHints) {
      if (transcript.toLowerCase().includes(location)) {
        entities.push({ type: "location", value: location, normalizedValue: location, confidence: 0.72, sourceText: location });
      }
    }

    return this.dedupe(entities);
  }

  private pushMatches(
    entities: ExtractedEntity[],
    transcript: string,
    regex: RegExp,
    type: ExtractedEntity["type"],
    confidence: number
  ): void {
    for (const match of transcript.matchAll(regex)) {
      const value = match[0].trim();
      if (value) {
        entities.push({ type, value, normalizedValue: value.toLowerCase(), confidence, sourceText: value });
      }
    }
  }

  private dedupe(entities: ExtractedEntity[]): ExtractedEntity[] {
    const seen = new Set<string>();
    return entities.filter((entity) => {
      const key = `${entity.type}:${entity.normalizedValue ?? entity.value}`.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
}
