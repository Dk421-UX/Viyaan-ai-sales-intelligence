export type SupportedConversationLanguage = "en" | "ta" | "tanglish" | "mixed" | "unknown";

export type ConversationIntent =
  | "new_lead"
  | "project_inquiry"
  | "pricing_inquiry"
  | "site_visit"
  | "follow_up"
  | "objection"
  | "negotiation"
  | "document_request"
  | "booking_signal"
  | "support"
  | "unknown";

export type BuyingStage =
  | "Exploring"
  | "Interested"
  | "Comparing"
  | "Site Visit Planned"
  | "Site Visit Completed"
  | "Negotiating"
  | "Booking Ready";

export type CustomerEmotion =
  | "Curious"
  | "Interested"
  | "Excited"
  | "Hesitant"
  | "Confused"
  | "Comparing"
  | "Price Sensitive"
  | "Trust Building";

export interface HiddenObjection {
  hiddenObjection: string;
  reason: string;
  recommendedAction: string;
}

export type SentimentLabel = "positive" | "neutral" | "negative" | "mixed";

export interface ExtractedEntity {
  type:
    | "person"
    | "phone"
    | "email"
    | "budget"
    | "location"
    | "project"
    | "date"
    | "unit_type"
    | "amenity"
    | "objection"
    | "requirement";
  value: string;
  normalizedValue?: string;
  confidence: number;
  sourceText: string;
}

export interface ConversationObjection {
  type: "price" | "location" | "trust" | "timeline" | "amenity" | "legal" | "competition" | "unknown";
  text: string;
  confidence: number;
}

export interface ConversationOpportunity {
  type: "site_visit" | "booking" | "upsell" | "referral" | "document_send" | "follow_up";
  title: string;
  confidence: number;
}

export interface ConversationActionItem {
  title: string;
  dueAt?: string;
  priority: "low" | "normal" | "high" | "urgent";
  source: "ai" | "rule";
}

export interface ConversationIntelligenceResult {
  originalTranscript: string;
  normalizedTranscript: string;
  language: SupportedConversationLanguage;
  intent: ConversationIntent;
  buyingStage: BuyingStage;
  customerEmotion: CustomerEmotion;
  hiddenObjection: HiddenObjection;
  sentiment: SentimentLabel;
  entities: ExtractedEntity[];
  objections: ConversationObjection[];
  opportunities: ConversationOpportunity[];
  reminders: ConversationActionItem[];
  followUps: ConversationActionItem[];
  nextBestAction: string;
  summary: string;
  confidence: number;
}
