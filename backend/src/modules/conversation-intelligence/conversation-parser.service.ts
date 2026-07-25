import { ConversationClassifier } from "./conversation-classifier.js";
import type { ConversationActionItem, ConversationIntelligenceResult } from "./conversation-intelligence.types.js";
import { EntityExtractor } from "./entity-extractor.js";
import { LanguageDetector } from "./language-detector.js";
import { TranscriptNormalizer } from "./transcript-normalizer.js";

export class ConversationParserService {
  constructor(
    private readonly languageDetector = new LanguageDetector(),
    private readonly normalizer = new TranscriptNormalizer(),
    private readonly entityExtractor = new EntityExtractor(),
    private readonly classifier = new ConversationClassifier()
  ) {}

  parse(transcript: string): ConversationIntelligenceResult {
    const normalizedTranscript = this.normalizer.normalize(transcript);
    const language = this.languageDetector.detect(normalizedTranscript);
    const intent = this.classifier.detectIntent(normalizedTranscript);
    const buyingStage = this.classifier.detectBuyingStage(normalizedTranscript);
    const sentiment = this.classifier.detectSentiment(normalizedTranscript);
    const entities = this.entityExtractor.extract(normalizedTranscript);
    const objections = this.classifier.detectObjections(normalizedTranscript);
    const opportunities = this.classifier.detectOpportunities(normalizedTranscript);
    const followUps = this.toActionItems(opportunities.filter((item) => item.type === "follow_up" || item.type === "site_visit"));

    return {
      originalTranscript: transcript,
      normalizedTranscript,
      language,
      intent,
      buyingStage,
      customerEmotion: sentiment === "positive" ? "Interested" : objections.length ? "Hesitant" : "Curious",
      hiddenObjection: {
        hiddenObjection: objections[0]?.text ?? "",
        reason: objections[0] ? "Detected from explicit objection keywords in the conversation." : "",
        recommendedAction: objections[0] ? this.nextBestAction(intent, opportunities) : ""
      },
      sentiment,
      entities,
      objections,
      opportunities,
      reminders: followUps,
      followUps,
      nextBestAction: this.nextBestAction(intent, opportunities),
      summary: this.summarize(normalizedTranscript),
      confidence: this.estimateConfidence(entities.length, objections.length, opportunities.length)
    };
  }

  private toActionItems(opportunities: { title: string }[]): ConversationActionItem[] {
    return opportunities.map((opportunity) => ({
      title: opportunity.title,
      priority: "normal",
      source: "rule"
    }));
  }

  private nextBestAction(intent: string, opportunities: { title: string }[]): string {
    if (opportunities[0]) return opportunities[0].title;
    if (intent === "pricing_inquiry") return "Answer pricing only from official knowledge and offer to share approved details.";
    if (intent === "project_inquiry") return "Ask one natural qualifying question and retrieve matching official project knowledge.";
    return "Acknowledge the customer and continue gathering requirements naturally.";
  }

  private summarize(text: string): string {
    const max = 220;
    return text.length <= max ? text : `${text.slice(0, max).trim()}...`;
  }

  private estimateConfidence(entityCount: number, objectionCount: number, opportunityCount: number): number {
    return Math.min(0.95, 0.55 + entityCount * 0.04 + objectionCount * 0.08 + opportunityCount * 0.07);
  }
}
