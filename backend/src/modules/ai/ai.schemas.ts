import { z } from "zod";

// Coerce anything to string (objects get JSON.stringified)
const str = (fallback = "") =>
  z.preprocess(
    (v) => (v == null ? fallback : typeof v === "object" ? JSON.stringify(v) : String(v)),
    z.string().default(fallback)
  );

// Coerce anything to a clamped number
function num(min: number, max: number, fallback: number) {
  return z.preprocess(
    (v) => {
      const n = Number(v);
      if (!Number.isFinite(n)) return fallback;
      return Math.max(min, Math.min(max, n));
    },
    z.number().min(min).max(max).default(fallback)
  );
}

// Safe enums that fall back gracefully instead of throwing
const intentEnum = z
  .enum(["new_lead","project_inquiry","pricing_inquiry","site_visit","follow_up","objection","negotiation","document_request","booking_signal","support","unknown"])
  .catch("unknown");

const buyingStageEnum = z
  .enum(["Exploring","Interested","Comparing","Site Visit Planned","Site Visit Completed","Negotiating","Booking Ready"])
  .catch("Interested");

const customerEmotionEnum = z
  .enum(["Curious","Interested","Excited","Hesitant","Confused","Comparing","Price Sensitive","Trust Building"])
  .catch("Interested");

const sentimentEnum = z.enum(["positive","neutral","negative","mixed"]).catch("neutral");
const languageEnum  = z.enum(["en","ta","tanglish","mixed","unknown"]).catch("en");
const priorityEnum  = z.enum(["low","normal","high","urgent"]).catch("normal");
const sourceEnum    = z.enum(["ai","rule"]).catch("ai");

export const aiConversationAnalysisSchema = z.object({
  // ── Transcript ──────────────────────────────────────────────────────────────
  originalTranscript:  str().optional(),
  normalizedTranscript: str(),
  language:    languageEnum,
  intent:      intentEnum,
  buyingStage: buyingStageEnum,
  customerEmotion: customerEmotionEnum,
  hiddenObjection: z.object({
    hiddenObjection: str(),
    reason: str(),
    recommendedAction: str()
  }).default({ hiddenObjection: "", reason: "", recommendedAction: "" }),
  sentiment:   sentimentEnum,

  // ── Extraction arrays ───────────────────────────────────────────────────────
  entities: z.array(
    z.object({
      type:            z.string().default("unknown"),
      value:           z.string().default(""),
      normalizedValue: z.string().optional(),
      confidence:      num(0, 1, 0.7),
      sourceText:      z.string().default("")
    })
  ).default([]),

  objections: z.array(
    z.object({
      type:       z.string().default("unknown"),
      text:       z.string().default(""),
      confidence: num(0, 1, 0.7)
    })
  ).default([]),

  opportunities: z.array(
    z.object({
      type:       z.string().default("unknown"),
      title:      z.string().default(""),
      confidence: num(0, 1, 0.7)
    })
  ).default([]),

  reminders: z.array(
    z.object({
      title:    z.string().default(""),
      dueAt:    z.string().optional(),
      priority: priorityEnum,
      source:   sourceEnum
    })
  ).default([]),

  followUps: z.array(
    z.object({
      title:    z.string().default(""),
      dueAt:    z.string().optional(),
      priority: priorityEnum,
      source:   sourceEnum
    })
  ).default([]),

  customerMemoryUpdates: z.array(
    z.object({
      memoryType: z.string().default("unknown"),
      value:      z.unknown(),
      confidence: num(0, 1, 0.7),
      source:     z.string().default("conversation")
    })
  ).default([]),

  nextBestActions: z.array(
    z.object({
      title:    z.string().default(""),
      dueAt:    z.string().optional(),
      priority: z.string().optional()
    })
  ).default([]),

  // ── Core strings ────────────────────────────────────────────────────────────
  suggestedResponse: str(),
  nextBestAction:    str(),
  summary:           str(),
  confidence:        num(0, 1, 0.7),

  // ── V2 enriched fields (all default to empty string if omitted) ─────────────
  meetingSummary:         str(),
  conversationSummary:    str(),
  customerProfile:        str(),
  requirements:           str(),
  budget:                 str(),
  painPoints:             str(),
  timeline:               str(),
  decisionMaker:          str(),
  competitors:            str(),
  urgency:                str("medium"),
  riskScore:              num(0, 10, 0),
  opportunityScore:       num(0, 10, 5),
  recommendedNextAction:  str(),
  suggestedWhatsAppMessage: str(),
  suggestedEmail:         str(),
  suggestedCallScript:    str(),
  confidenceScore:        num(0, 1, 0.7)
});

export type AiConversationAnalysisSchema = z.infer<typeof aiConversationAnalysisSchema>;
