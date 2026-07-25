import { describe, expect, it, vi } from "vitest";
import { ConversationService } from "./conversation.service.js";

// Mock Repositories and Services
const mockConversationRepo = {
  create: vi.fn().mockResolvedValue({ id: "conv-123", workspace_id: "ws-1", occurred_at: new Date().toISOString() }),
  attachAnalysis: vi.fn().mockResolvedValue({ id: "conv-123", analysis: { validated: true } })
};

const mockAiService = {
  processTranscript: vi.fn().mockResolvedValue({
    detectedLanguage: "en",
    cleanTranscript: "Aditya wants a 3BHK villa",
    aiReadyTranscript: "Aditya wants a 3BHK villa"
  }),
  analyzeConversation: vi.fn().mockResolvedValue({
    originalTranscript: "Aditya wants a 3BHK villa",
    normalizedTranscript: "Aditya wants a 3bhk villa",
    language: "en",
    intent: "pricing_inquiry",
    buyingStage: "Interested",
    customerEmotion: "Interested",
    hiddenObjection: { hiddenObjection: "", reason: "", recommendedAction: "" },
    sentiment: "positive",
    entities: [{ type: "unit_type", value: "3BHK", confidence: 0.9 }],
    objections: [],
    opportunities: [],
    customerMemoryUpdates: [
      { memoryType: "unit_type", value: "3BHK", confidence: 0.9, source: "conversation" }
    ],
    suggestedResponse: "Sure, let me check that.",
    nextBestActions: []
  })
};

const mockKnowledgeService = {
  searchCompanyKnowledge: vi.fn().mockResolvedValue([]),
  createDocument: vi.fn().mockResolvedValue({ id: "knowledge-123" })
};

const mockMemoryMergeService = {
  merge: vi.fn().mockResolvedValue(undefined),
  timeline: vi.fn().mockResolvedValue([])
};

const mockTaskService = {
  createTask: vi.fn().mockResolvedValue({ id: "task-123" })
};

const mockCustomerRepo = {
  findById: vi.fn().mockResolvedValue({ id: "cust-456", display_name: "Aditya", buying_stage: "Interested" }),
  update: vi.fn().mockResolvedValue({ id: "cust-456", display_name: "Aditya", buying_stage: "Interested" })
};

const mockTaskRepo = {
  list: vi.fn().mockResolvedValue([])
};

const mockProjectRepo = {
  list: vi.fn().mockResolvedValue([])
};

describe("ConversationService Ingest Pipeline", () => {
  it("orchestrates ingestion, analysis, search, memory merge and attachment", async () => {
    mockConversationRepo.list = vi.fn().mockResolvedValue({ items: [] }) as any;

    const service = new ConversationService(
      mockConversationRepo as any,
      mockAiService as any,
      mockKnowledgeService as any,
      mockMemoryMergeService as any,
      mockTaskService as any,
      mockCustomerRepo as any,
      mockTaskRepo as any,
      mockProjectRepo as any
    );

    const input = {
      customerId: "cust-456",
      channel: "voice" as const,
      transcript: "Aditya wants a 3BHK villa"
    };

    const result = await service.ingest("ws-1", "emp-789", input);

    expect(mockConversationRepo.create).toHaveBeenCalledWith("ws-1", "emp-789", expect.objectContaining({
      transcript: input.transcript,
      metadata: expect.objectContaining({
        transcriptStages: expect.any(Object),
        detectedLanguage: "en"
      })
    }));
    expect(mockKnowledgeService.searchCompanyKnowledge).toHaveBeenCalledWith("ws-1", "Aditya wants a 3BHK villa");
    expect(mockAiService.analyzeConversation).toHaveBeenCalled();
    expect(mockMemoryMergeService.merge).toHaveBeenCalled();
    expect(mockCustomerRepo.update).toHaveBeenCalledWith("ws-1", "cust-456", { buyingStage: "Interested" });
    expect(mockKnowledgeService.createDocument).toHaveBeenCalledWith("ws-1", expect.objectContaining({
      sourceType: "employee_learning",
      tags: expect.arrayContaining(["conversation", "employee_learning"])
    }));
    expect(mockConversationRepo.attachAnalysis).toHaveBeenCalledWith("conv-123", expect.any(Object));
    expect(result.conversation.id).toBe("conv-123");
  });
});
