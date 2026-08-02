import { GroqProvider } from "./providers/groq.provider.js";
import type { AiProvider } from "./providers/ai-provider.js";
import { PromptRepository } from "./prompts/prompt.repository.js";
import { ResponseParser } from "./response-parser.js";
import { AiLogRepository } from "./ai-log.repository.js";
import type { ConversationIntelligenceResult } from "../conversation-intelligence/conversation-intelligence.types.js";
import { JsonSchemaValidator } from "./json-schema-validator.js";
import { RetryPolicy } from "./retry-policy.js";
import { aiConversationAnalysisSchema } from "./ai.schemas.js";

export interface ConversationAnalysis extends ConversationIntelligenceResult {
  customerMemoryUpdates: Array<{
    memoryType: string;
    value: unknown;
    confidence: number;
    source: string;
  }>;
  suggestedResponse: string;
  nextBestActions: Array<{ title: string; dueAt?: string; priority?: string }>;
  customerEmotion: "Curious" | "Interested" | "Excited" | "Hesitant" | "Confused" | "Comparing" | "Price Sensitive" | "Trust Building";
  hiddenObjection: {
    hiddenObjection: string;
    reason: string;
    recommendedAction: string;
  };
  // V2
  meetingSummary: string;
  conversationSummary: string;
  customerProfile: string;
  requirements: string;
  budget: string;
  painPoints: string;
  timeline: string;
  decisionMaker: string;
  competitors: string;
  urgency: string;
  riskScore: number;
  opportunityScore: number;
  recommendedNextAction: string;
  suggestedWhatsAppMessage: string;
  suggestedEmail: string;
  suggestedCallScript: string;
  confidenceScore: number;
}

export class AiService {
  constructor(
    private readonly provider: AiProvider = new GroqProvider(),
    private readonly promptRepository = new PromptRepository(),
    private readonly parser = new ResponseParser(),
    private readonly aiLogRepository = new AiLogRepository(),
    private readonly schemaValidator = new JsonSchemaValidator(),
    private readonly retryPolicy = new RetryPolicy()
  ) {}

  async processTranscript(workspaceId: string, rawTranscript: string): Promise<{
    detectedLanguage: string;
    cleanTranscript: string;
    aiReadyTranscript: string;
  }> {
    const system = [
      "You are an expert sales conversation transcription pipeline engine.",
      "Analyze the raw transcription text and perform:",
      "1. Language Detection: Identify if the language is English, Tamil, Tanglish, or Mixed. Support mixed-language code-switching naturally.",
      "2. Transcript Cleaning: Remove unnecessary filler words (like um, uh, like), correct punctuation, normalize capitalization and spacing, and separate speakers if possible. Do NOT change customer meaning or intent.",
      "3. AI-Ready Transcript: Generate a structured representation of the transcript showing speakers, conversation flow, and key entities. This version is optimized for analytical reasoning.",
      "",
      "Respond strictly in JSON format matching this schema:",
      "{",
      "  \"detectedLanguage\": \"English | Tamil | Tanglish | Mixed\",",
      "  \"cleanTranscript\": \"the cleaned readable transcript string\",",
      "  \"aiReadyTranscript\": \"the structured transcript formatted for AI reasoning\"",
      "}"
    ].join("\n");

    try {
      const response = await this.retryPolicy.execute(() =>
        this.provider.generate({
          promptName: "transcript-pipeline",
          promptVersion: "v1",
          system,
          user: rawTranscript,
          metadata: { workspaceId }
        })
      );

      const parsed = this.parser.parseJson<any>(response.text);
      let clean = parsed?.cleanTranscript;
      if (clean && typeof clean === "object") {
        clean = JSON.stringify(clean);
      }
      let aiReady = parsed?.aiReadyTranscript;
      if (aiReady && typeof aiReady === "object") {
        aiReady = JSON.stringify(aiReady);
      }

      return {
        detectedLanguage: String(parsed?.detectedLanguage || "English"),
        cleanTranscript: String(clean || rawTranscript),
        aiReadyTranscript: String(aiReady || rawTranscript)
      };
    } catch (error) {
      console.warn("Transcript cleaning pipeline failed, using fallback raw transcript:", error);
      return {
        detectedLanguage: "English",
        cleanTranscript: rawTranscript,
        aiReadyTranscript: rawTranscript
      };
    }
  }

  async analyzeConversation(workspaceId: string, transcript: string, context: Record<string, unknown>) {
    const promptName = "conversation-analysis";
    const promptVersion = "v1";
    try {
      const prompt = await this.promptRepository.load(promptName, promptVersion);
      const user = JSON.stringify({ transcript, context });
      const response = await this.retryPolicy.execute(() =>
        this.provider.generate({
          promptName: prompt.name,
          promptVersion: prompt.version,
          system: prompt.system,
          user,
          metadata: { workspaceId }
        })
      );
      await this.aiLogRepository.record({
        workspaceId,
        provider: this.provider.name,
        promptName: prompt.name,
        promptVersion: prompt.version,
        latencyMs: response.latencyMs,
        status: "success",
        metadata: { fallbackUsed: false }
      });
      const parsed = this.parser.parseJson<unknown>(response.text);
      return this.schemaValidator.validate(aiConversationAnalysisSchema, this.normalizeAnalysis(parsed)) as ConversationAnalysis;
    } catch (error) {
      await this.aiLogRepository.record({
        workspaceId,
        provider: this.provider.name,
        promptName,
        promptVersion,
        latencyMs: 0,
        status: "failure",
        metadata: { fallbackUsed: false, reason: error instanceof Error ? error.message : "unknown" }
      });
      throw error;
    }
  }

  private normalizeAnalysis(value: unknown): unknown {
    if (!value || typeof value !== "object" || Array.isArray(value)) return value;
    const analysis = { ...(value as Record<string, unknown>) };

    // ── Alias resolution: handle variant field names Groq may use ───────────
    // normalizedTranscript aliases
    if (!analysis.normalizedTranscript) {
      analysis.normalizedTranscript =
        analysis.cleanedTranscript ??
        analysis.cleaned_transcript ??
        analysis.cleanTranscript ??
        analysis.transcript ??
        analysis.originalTranscript ??
        "";
    }
    if (analysis.normalizedTranscript && typeof analysis.normalizedTranscript === "object") {
      analysis.normalizedTranscript = JSON.stringify(analysis.normalizedTranscript);
    }
    if (analysis.originalTranscript && typeof analysis.originalTranscript === "object") {
      analysis.originalTranscript = JSON.stringify(analysis.originalTranscript);
    }

    // summary aliases
    if (!analysis.summary) {
      analysis.summary =
        analysis.meetingSummary ??
        analysis.conversationSummary ??
        analysis.meeting_summary ??
        "";
    }
    // nextBestAction aliases
    if (!analysis.nextBestAction) {
      analysis.nextBestAction =
        analysis.recommendedNextAction ??
        analysis.next_best_action ??
        analysis.recommendation ??
        "";
    }
    analysis.nextBestAction = this.limitWords(String(analysis.nextBestAction ?? ""), 20);
    analysis.recommendedNextAction = this.limitWords(String(analysis.recommendedNextAction ?? analysis.nextBestAction ?? ""), 20);
    if (!analysis.nextBestAction && analysis.recommendedNextAction) {
      analysis.nextBestAction = analysis.recommendedNextAction;
    }
    // suggestedResponse aliases
    if (!analysis.suggestedResponse) {
      analysis.suggestedResponse =
        analysis.suggested_response ??
        analysis.nextBestAction ??
        "";
    }
    // confidence aliases
    if (analysis.confidence == null) {
      analysis.confidence = analysis.confidenceScore ?? 0.7;
    }
    analysis.buyingStage = this.toBuyingStage(analysis.buyingStage);
    analysis.customerEmotion = this.toCustomerEmotion(analysis.customerEmotion ?? analysis.emotion ?? analysis.sentiment);
    analysis.hiddenObjection = this.toHiddenObjection(analysis.hiddenObjection ?? analysis.hidden_objection ?? analysis.primaryObjection);

    const arrayFields = [
      "entities",
      "objections",
      "opportunities",
      "reminders",
      "followUps",
      "customerMemoryUpdates",
      "nextBestActions"
    ];

    for (const field of arrayFields) {
      const item = analysis[field];
      if (Array.isArray(item)) {
        analysis[field] = item
          .filter((entry) => entry && typeof entry === "object")
          .map((entry, index) => this.normalizeArrayEntry(field, entry as Record<string, unknown>, String(index)));
      } else if (item && typeof item === "object") {
        analysis[field] = Object.entries(item as Record<string, unknown>)
          .filter(([, entry]) => entry && typeof entry === "object")
          .map(([key, entry]) => this.normalizeArrayEntry(field, entry as Record<string, unknown>, key));
      } else {
        analysis[field] = [];
      }
    }

    // Ensure all V2 fields are present with sensible defaults if missing
    const stringFields = ["meetingSummary", "conversationSummary", "customerProfile", "requirements", "budget", "painPoints", "timeline", "decisionMaker", "competitors", "urgency", "recommendedNextAction", "suggestedWhatsAppMessage", "suggestedEmail", "suggestedCallScript"];
    for (const field of stringFields) {
      const val = analysis[field];
      if (val && typeof val === "object") {
        analysis[field] = JSON.stringify(val);
      } else {
        analysis[field] = String(val ?? (
          field === "meetingSummary" || field === "conversationSummary" ? (analysis.summary ?? "") :
          field === "recommendedNextAction" ? (analysis.nextBestAction ?? "") :
          field === "urgency" ? "medium" : ""
        ));
      }
    }
    analysis.riskScore = Number(analysis.riskScore ?? 0);
    analysis.opportunityScore = Number(analysis.opportunityScore ?? 0);
    analysis.confidenceScore = Number(analysis.confidenceScore ?? analysis.confidence ?? 0.7);
    const normalizedNextBestActions = Array.isArray(analysis.nextBestActions) ? analysis.nextBestActions : [];
    analysis.nextBestActions = analysis.nextBestAction
      ? [{ title: analysis.nextBestAction, priority: "high" }]
      : normalizedNextBestActions.slice(0, 1);

    return this.removeNullOptionalFields(analysis);
  }

  private normalizeArrayEntry(field: string, entry: Record<string, unknown>, key: string) {
    const cleaned = this.removeNullOptionalFields(entry) as Record<string, unknown>;
    if (field === "entities") {
      return {
        type: String(cleaned.type ?? key),
        value: String(cleaned.value ?? cleaned.name ?? cleaned.text ?? key),
        ...(typeof cleaned.normalizedValue === "string" ? { normalizedValue: cleaned.normalizedValue } : {}),
        confidence: this.toConfidence(cleaned.confidence),
        sourceText: String(cleaned.sourceText ?? cleaned.value ?? cleaned.name ?? cleaned.text ?? key)
      };
    }
    if (field === "objections") {
      return {
        type: String(cleaned.type ?? "unknown"),
        text: String(cleaned.text ?? cleaned.title ?? cleaned.value ?? key),
        confidence: this.toConfidence(cleaned.confidence)
      };
    }
    if (field === "opportunities") {
      return {
        type: String(cleaned.type ?? "unknown"),
        title: String(cleaned.title ?? cleaned.text ?? cleaned.value ?? key),
        confidence: this.toConfidence(cleaned.confidence)
      };
    }
    if (field === "reminders" || field === "followUps") {
      return {
        title: String(cleaned.title ?? cleaned.text ?? cleaned.value ?? key),
        ...(typeof cleaned.dueAt === "string" ? { dueAt: cleaned.dueAt } : {}),
        priority: this.toPriority(cleaned.priority),
        source: cleaned.source === "rule" ? "rule" : "ai"
      };
    }
    if (field === "customerMemoryUpdates") {
      return {
        memoryType: String(cleaned.memoryType ?? cleaned.type ?? key),
        value: cleaned.value ?? cleaned,
        confidence: this.toConfidence(cleaned.confidence),
        source: String(cleaned.source ?? "conversation")
      };
    }
    if (field === "nextBestActions") {
      return {
        title: String(cleaned.title ?? cleaned.text ?? cleaned.value ?? key),
        ...(typeof cleaned.dueAt === "string" ? { dueAt: cleaned.dueAt } : {}),
        ...(typeof cleaned.priority === "string" ? { priority: this.toPriority(cleaned.priority) } : {})
      };
    }
    return cleaned;
  }

  private removeNullOptionalFields(value: unknown): unknown {
    if (Array.isArray(value)) return value.map((item) => this.removeNullOptionalFields(item));
    if (!value || typeof value !== "object") return value;
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, item]) => item !== null)
        .map(([key, item]) => [key, this.removeNullOptionalFields(item)])
    );
  }

  private toConfidence(value: unknown) {
    if (typeof value === "number" && Number.isFinite(value)) return Math.max(0, Math.min(1, value));
    return 0.7;
  }

  private toPriority(value: unknown) {
    if (value === "low" || value === "normal" || value === "high" || value === "urgent") return value;
    if (value === "medium") return "normal";
    return "normal";
  }

  private toBuyingStage(value: unknown) {
    const normalized = String(value ?? "").trim().toLowerCase().replace(/[_-]+/g, " ");
    const direct: Record<string, string> = {
      exploring: "Exploring",
      awareness: "Exploring",
      new: "Exploring",
      interested: "Interested",
      interest: "Interested",
      comparing: "Comparing",
      consideration: "Comparing",
      compare: "Comparing",
      intent: "Site Visit Planned",
      "site visit": "Site Visit Planned",
      "site visit planned": "Site Visit Planned",
      "site visit completed": "Site Visit Completed",
      visited: "Site Visit Completed",
      negotiating: "Negotiating",
      negotiation: "Negotiating",
      booking: "Booking Ready",
      "booking ready": "Booking Ready",
      "booking signal": "Booking Ready"
    };
    return direct[normalized] ?? "Interested";
  }

  private toCustomerEmotion(value: unknown) {
    const normalized = String(value ?? "").trim().toLowerCase().replace(/[_-]+/g, " ");
    const direct: Record<string, string> = {
      curious: "Curious",
      interested: "Interested",
      positive: "Interested",
      excited: "Excited",
      hesitant: "Hesitant",
      negative: "Hesitant",
      confused: "Confused",
      comparing: "Comparing",
      mixed: "Comparing",
      "price sensitive": "Price Sensitive",
      price: "Price Sensitive",
      trust: "Trust Building",
      "trust building": "Trust Building"
    };
    return direct[normalized] ?? "Interested";
  }

  private toHiddenObjection(value: unknown): { hiddenObjection: string; reason: string; recommendedAction: string } {
    const fallback = { hiddenObjection: "", reason: "", recommendedAction: "" };
    if (!value) return fallback;
    if (typeof value === "string") {
      return { ...fallback, hiddenObjection: value };
    }
    if (Array.isArray(value)) {
      return this.toHiddenObjection(value[0]);
    }
    if (typeof value !== "object") return fallback;
    const entry = value as Record<string, unknown>;
    return {
      hiddenObjection: String(entry.hiddenObjection ?? entry.objection ?? entry.title ?? ""),
      reason: String(entry.reason ?? entry.evidence ?? ""),
      recommendedAction: this.limitWords(String(entry.recommendedAction ?? entry.action ?? ""), 20)
    };
  }

  private limitWords(value: string, maxWords: number): string {
    const words = value.trim().split(/\s+/).filter(Boolean);
    if (words.length <= maxWords) return value.trim();
    return words.slice(0, maxWords).join(" ");
  }

  private toConversationAnalysis(parsed: ConversationIntelligenceResult): ConversationAnalysis {
    return {
      ...parsed,
      customerMemoryUpdates: parsed.entities.map((entity) => ({
        memoryType: entity.type,
        value: {
          value: entity.value,
          normalizedValue: entity.normalizedValue,
          language: parsed.language
        },
        confidence: entity.confidence,
        source: "conversation"
      })),
      suggestedResponse: parsed.nextBestAction,
      nextBestActions: parsed.followUps.map((item) => ({
        title: item.title,
        ...(item.dueAt ? { dueAt: item.dueAt } : {}),
        priority: item.priority
      })),
      meetingSummary: parsed.summary ?? "",
      customerEmotion: parsed.customerEmotion ?? "Interested",
      hiddenObjection: parsed.hiddenObjection ?? { hiddenObjection: "", reason: "", recommendedAction: "" },
      conversationSummary: parsed.summary ?? "",
      customerProfile: "",
      requirements: "",
      budget: "",
      painPoints: "",
      timeline: "",
      decisionMaker: "",
      competitors: "",
      urgency: "medium",
      riskScore: 0,
      opportunityScore: 0,
      recommendedNextAction: parsed.nextBestAction ?? "",
      suggestedWhatsAppMessage: "",
      suggestedEmail: "",
      suggestedCallScript: "",
      confidenceScore: parsed.confidence ?? 0.7
    };
  }

  async analyzeProjectDocument(workspaceId: string, documentType: string, content: string): Promise<any> {
    const system = [
      "You are an expert real estate data extraction agent representing Nova Lifespace.",
      `Extract and organize structured project knowledge from this ${documentType} text.`,
      "Analyze the text thoroughly and populate the matching fields below in a clean, highly structured format.",
      "Extract details under the following keys if present (return null or empty array if not mentioned):",
      "- name (project name, e.g. Nova Vasantham Avenue, Nova Edens, Nova Diya Garden)",
      "- city (e.g. Chennai, Coimbatore, etc.)",
      "- location (neighborhood, e.g. Manapakkam, Siruseri, Anna Nagar)",
      "- projectType (e.g. Plots, Apartments, Villas, Mixed)",
      "- status (e.g. Active, Sold Out, Upcoming)",
      "- description (narrative summary of the project)",
      "- highlights (array of key highlights)",
      "- configurations (array of available BHK types, e.g. ['2BHK', '3BHK'])",
      "- totalUnits (number of units/plots, e.g. 133)",
      "- plots (array of objects with plotNumber, sizeSqFt, facing, roadWidthFt, status)",
      "- apartments (array of objects with flatNumber, configuration, carpetAreaSqFt, superBuiltUpAreaSqFt, facing, status)",
      "- villas (array of objects with villaNumber, configuration, builtUpAreaSqFt, facing, status)",
      "- towers (array of objects with name, floorsCount, unitsCount)",
      "- blocks (array of blocks/phases)",
      "- pricing (starting price or price range description)",
      "- offers (current festival offers or discounts)",
      "- amenities (array of amenities, e.g. Gated community, Clubhouse, Solar street lights, Stormwater drain, Metro water)",
      "- specifications (array of construction specs, e.g. CMDA approved, RERA number, structure details)",
      "- connectivity (nearby landmarks like schools, hospitals, IT parks, airports with transit times)",
      "- usps (key unique selling points)",
      "- faqs (array of objects with question and answer)",
      "- salesNotes (pricing per sqft, booking terms, RERA registrations)",
      "",
      "For Layout Plans, extract plot numbers, road widths (e.g. 20' WIDE ROAD, 24' WIDE ROAD, 30' WIDE ROAD), park areas (e.g. PP1, PP2, PARK -1, PARK -2), entries/exits, clubhouse and corner units.",
      "For Floor Plans, extract room configurations, room dimensions, utility areas, balconies, tower name, and floor level.",
      "For Brochures, extract location advantages, amenities, builder details, specs, connectivity metrics.",
      "",
      "Respond strictly in valid JSON format matching this schema:",
      "{",
      "  \"project\": { ...all extracted fields... }",
      "}"
    ].join("\n");

    try {
      const response = await this.retryPolicy.execute(() =>
        this.provider.generate({
          promptName: "project-knowledge-extractor",
          promptVersion: "v1",
          system,
          user: content,
          metadata: { workspaceId }
        })
      );

      const parsed = this.parser.parseJson<any>(response.text);
      return parsed?.project || parsed || {};
    } catch (error) {
      console.warn("Project document extraction failed:", error);
      return {};
    }
  }

  async analyzeCustomerNotes(workspaceId: string, notesContext: {
    customerInfo: string;
    propertyInfo: string;
    interactionNotes: string;
    loanInfo?: string;
    financialInfo?: string;
    conversationNotes?: string;
    followUpNotes?: string;
  }): Promise<any> {
    const system = [
      "You are an expert CRM sales intelligence AI agent.",
      "Analyze the provided customer notes, property details, and interaction context to extract deep sales insights.",
      "You MUST respond strictly in valid JSON format matching the following schema. Return null or empty array if not mentioned/cannot be determined:",
      "{",
      "  \"customerSentiment\": \"Curious | Interested | Excited | Hesitant | Confused | Comparing | Price Sensitive | Trust Building\",",
      "  \"buyingIntent\": \"Low | Medium | High\",",
      "  \"urgency\": \"Low | Medium | High\",",
      "  \"objections\": [\"list of objections extracted, e.g. price too high, location connectivity, loan rejection risk\"],",
      "  \"painPoints\": [\"list of user pain points, e.g. currently renting, long commute, need space for parents\"],",
      "  \"riskFactors\": [\"list of risks, e.g. dependency on old property sale, budget stretch, co-applicant signature pending\"],",
      "  \"financialReadiness\": \"Ready with Downpayment | Awaiting Loan Approval | Funding from Assets | Budget Constraint\",",
      "  \"competitorMentions\": [\"list of builders or projects mentioned, e.g. Casagrand, Alliance, TVS\"],",
      "  \"loanEligibilityIndicators\": \"High Eligibility | Self-Employed Doc Pending | Co-applicant required | Low CIBIL concern\",",
      "  \"propertyPreference\": \"e.g. 2BHK East facing, Corner Plot, North road wide\",",
      "  \"familyRequirements\": \"e.g. Near school for kids, Ground floor for parents, Gated security\",",
      "  \"nextBestAction\": \"Specific concrete action plan for the sales employee\",",
      "  \"recommendedFollowUp\": \"Description of the immediate follow-up schedule and content\",",
      "  \"leadStage\": \"New | Unqualified | Initial Contact | Site Visit Scheduled | Negotiation | Booking Completed\",",
      "  \"leadScore\": 0-100 integer representing lead quality,",
      "  \"conversionProbability\": 0.0-100.0 numeric percentage,",
      "  \"priority\": \"Low | Medium | High | Urgent\"",
      "}"
    ].join("\n");

    const user = JSON.stringify(notesContext);

    try {
      const response = await this.retryPolicy.execute(() =>
        this.provider.generate({
          promptName: "customer-notes-analysis",
          promptVersion: "v1",
          system,
          user,
          metadata: { workspaceId }
        })
      );

      return this.parser.parseJson<any>(response.text);
    } catch (error) {
      console.error("AI Customer Notes analysis failed:", error);
      return {
        customerSentiment: "Curious",
        buyingIntent: "Medium",
        urgency: "Medium",
        objections: [],
        painPoints: [],
        riskFactors: [],
        financialReadiness: "Ready with Downpayment",
        competitorMentions: [],
        loanEligibilityIndicators: "High Eligibility",
        propertyPreference: "Not Specified",
        familyRequirements: "Not Specified",
        nextBestAction: "Schedule a follow-up call to detail amenities.",
        recommendedFollowUp: "Call in 2 days",
        leadStage: "Initial Contact",
        leadScore: 50,
        conversionProbability: 40,
        priority: "Medium"
      };
    }
  }

  async generateDashboardInsights(workspaceId: string, stats: {
    teamName: string;
    totalTeamMembers: number;
    completedProfiles: number;
    pendingProfiles: number;
    todayAverageScore: number;
    weeklyAverageScore: number;
    totalCalls: number;
    totalMeetings: number;
    totalSiteVisits: number;
    totalReVisits: number;
    totalWalkIns: number;
    totalDrops: number;
    totalRnr: number;
    totalBookings: number;
    totalFollowUps: number;
    targetAchievement: number;
    topPerformer: string;
    pendingEntriesCount: number;
    pendingMembersList: string[];
  }): Promise<string[]> {
    const system = [
      "You are a Sales Operations Analyst AI representing Nova Company (Nova Lifespace).",
      "Analyze the team's live CRM performance statistics and generate 3 to 5 high-impact, professional insights.",
      "",
      "STRICT BUSINESS RULES:",
      "1. You MUST interpret the complete Sales Funnel (Calls -> Meetings -> Site Visits -> Bookings -> Follow-ups). Never evaluate only one activity.",
      "2. Never simply repeat dashboard numbers. (e.g. Do NOT output: 'The team completed 40 calls, 12 site visits and 2 bookings.'). Interpret the progression and health instead.",
      "3. Classify the performance levels internally using these guidelines (do not expose the raw levels to employees, only mention the assessment for the AGM/Admin):",
      "   - Elite: Outstanding progression, high conversion, strong follow-up discipline.",
      "   - Good: Healthy calls, strong site visit conversion, consistent bookings, healthy pipeline.",
      "   - Basic: Operational expectations met, minimum active pipeline.",
      "   - Low: Progression below expected benchmarks.",
      "   - Insufficient Data: Generate 'Assessment Confidence: Low. Reason: Additional customer activity is required before reliable performance evaluation.' if activity is extremely low.",
      "4. Check for unusual/inconsistent progression and closing issues:",
      "   - Unusual: site visit to booking conversion rate >= 80% (recommend review).",
      "   - Weak closing: healthy calls/visits but zero bookings (recommend closing support / follow-up improvement).",
      "   - Inconsistent: site visits disproportionately high relative to calls.",
      "   - Broken funnel: progression stopped entirely at calls (no meetings or site visits).",
      "5. Use short, professional, concise enterprise wordings. Examples:",
      "   - 'Excellent Funnel Health'",
      "   - 'Healthy Funnel'",
      "   - 'Stable Performance'",
      "   - 'Operational Benchmark Met'",
      "   - 'Customer Engagement Improving'",
      "   - 'Booking Conversion Healthy'",
      "   - 'Follow-up Required'",
      "   - 'Closing Opportunity Identified'",
      "   - 'Pipeline Growing'",
      "   - 'Conversion Needs Improvement'",
      "   - 'Outstanding Sales Execution'",
      "6. Never generate long paragraphs. Keep each insight strictly under 1-2 lines.",
      "7. Format output strictly as a JSON object matching this schema:",
      "{",
      "  \"insights\": [",
      "    \"insight 1\",",
      "    \"insight 2\",",
      "    \"insight 3\"",
      "  ]",
      "}"
    ].join("\n");

    const user = JSON.stringify(stats);

    try {
      const response = await this.retryPolicy.execute(() =>
        this.provider.generate({
          promptName: "dashboard-insights-generator",
          promptVersion: "v1",
          system,
          user,
          metadata: { workspaceId }
        })
      );
      const parsed = this.parser.parseJson<any>(response.text);
      return Array.isArray(parsed?.insights) ? parsed.insights : [];
    } catch (error) {
      console.error("AI Dashboard Insights generation failed:", error);
      const fallback = [
        `Target achievement is currently at ${stats.targetAchievement}%.`,
        `${stats.pendingEntriesCount} team members have pending daily submissions today.`,
        `Team average performance is at ${stats.weeklyAverageScore}% this week.`
      ];
      if (stats.topPerformer) {
        fallback.push(`Top performer is ${stats.topPerformer} with outstanding metrics.`);
      }
      return fallback;
    }
  }
}
