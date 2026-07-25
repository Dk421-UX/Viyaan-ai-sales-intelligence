import { AiService } from "../ai/ai.service.js";
import { KnowledgeService } from "../knowledge/knowledge.service.js";
import { MemoryMergeService } from "../memory/memory-merge.service.js";
import { TaskService } from "../tasks/task.service.js";
import { ConversationRepository } from "./conversation.repository.js";
import type { ConversationIngestInput, ConversationListQuery } from "./conversation.validators.js";
import { CustomerRepository } from "../customers/customer.repository.js";
import { TaskRepository } from "../tasks/task.repository.js";
import { ProjectRepository } from "../projects/project.repository.js";

export class ConversationService {
  constructor(
    private readonly conversationRepository = new ConversationRepository(),
    private readonly aiService = new AiService(),
    private readonly knowledgeService = new KnowledgeService(),
    private readonly memoryMergeService = new MemoryMergeService(),
    private readonly taskService = new TaskService(),
    private readonly customerRepository = new CustomerRepository(),
    private readonly taskRepository = new TaskRepository(),
    private readonly projectRepository = new ProjectRepository()
  ) {}

  async ingest(workspaceId: string, employeeId: string, input: ConversationIngestInput, employeeProfile?: any) {
    // 1. Process transcript stages via AI pipeline
    const stages = await this.aiService.processTranscript(workspaceId, input.transcript);

    // Create conversation record with the original transcript and the transcriptStages metadata
    const updatedInput = {
      ...input,
      metadata: {
        ...(input.metadata ?? {}),
        transcriptStages: {
          original: input.transcript,
          clean: stages.cleanTranscript,
          aiReady: stages.aiReadyTranscript
        },
        detectedLanguage: stages.detectedLanguage
      }
    };

    const conversation = await this.conversationRepository.create(workspaceId, employeeId, updatedInput);
    
    // Search grounding using the clean or AI-ready transcript
    const knowledge = await this.knowledgeService.searchCompanyKnowledge(workspaceId, stages.cleanTranscript);

    // If metadata contains projectName, fetch project structured data and inject it into knowledge grounding!
    let projectContext = null;
    if (input.metadata && typeof input.metadata === "object") {
      const meta = input.metadata as Record<string, any>;
      if (meta.projectName) {
        try {
          const projects = await this.projectRepository.list(workspaceId);
          const matched = projects.find((p: any) => p.name.toLowerCase() === meta.projectName.toLowerCase());
          if (matched) {
            projectContext = matched.structured_data || {};
            // Inject to knowledge grounding
            knowledge.push({
              id: matched.id,
              category: "project_library",
              title: `Project Details: ${matched.name}`,
              summary: matched.description || matched.name,
              content: `Project Name: ${matched.name}. Location: ${matched.location || "Chennai"}. Structured Project Knowledge: ${JSON.stringify(projectContext)}`,
              source_url: null
            });
          }
        } catch (err) {
          console.warn("Failed to inject project context:", err);
        }
      }
    }

    // 1. Construct Employee Context
    const employeeContext = employeeProfile ? {
      name: employeeProfile.name,
      role: employeeProfile.position,
      department: employeeProfile.department ?? "Sales",
      office: employeeProfile.office ?? ""
    } : null;

    // 2. Construct Customer Context
    let customerContext = null;
    if (input.customerId) {
      const customer = await this.customerRepository.findById(workspaceId, input.customerId);
      const memory = await this.memoryMergeService.timeline(workspaceId, input.customerId);
      const prevConversationsResult = await this.conversationRepository.list(workspaceId, { 
        customerId: input.customerId, 
        page: 1, 
        pageSize: 5 
      });
      const prevConversations = prevConversationsResult.items.filter((c: any) => c.id !== conversation!.id);
      const allTasks = await this.taskRepository.list(workspaceId);
      const customerTasks = allTasks.filter((t: any) => t.customer_id === input.customerId);

      customerContext = {
        name: customer?.display_name,
        buyingStage: customer?.buying_stage,
        source: customer?.source,
        phone: customer?.phone,
        email: customer?.email,
        memory: memory.map(m => ({ 
          type: m.memory_type, 
          value: m.value, 
          confidence: m.confidence, 
          date: m.created_at 
        })),
        previousConversations: prevConversations.map((c: any) => ({ 
          date: c.occurred_at, 
          summary: c.summary, 
          transcriptSnippet: c.transcript.slice(0, 500) 
        })),
        tasks: customerTasks.map((t: any) => ({ 
          title: t.title, 
          status: t.status, 
          priority: t.priority, 
          dueAt: t.due_at 
        }))
      };
    }

    // 3. Construct Metadata Context
    const metadata = {
      channel: input.channel,
      occurredAt: input.occurredAt ?? new Date().toISOString(),
      durationSeconds: input.durationSeconds ?? null,
      currentDateTime: new Date().toISOString(),
      detectedLanguage: stages.detectedLanguage
    };

    // Analyze conversation with the complete enriched context using the AI-ready transcript!
    const analysis = await this.aiService.analyzeConversation(workspaceId, stages.aiReadyTranscript, {
      employee: employeeContext,
      customer: customerContext,
      companyKnowledge: knowledge,
      metadata
    });

    if (input.customerId) {
      await this.memoryMergeService.merge(
        workspaceId,
        analysis.customerMemoryUpdates.map((update) => ({
          customerId: input.customerId as string,
          memoryType: update.memoryType,
          value: update.value,
          confidence: update.confidence,
          source: update.source,
          conversationId: conversation!.id
        }))
      );

      if (analysis.buyingStage) {
        await this.customerRepository.update(workspaceId, input.customerId, {
          buyingStage: analysis.buyingStage
        });
      }
    }

    const generatedTasks = await this.createTasksFromAnalysis(workspaceId, employeeId, input.customerId, analysis);
    await this.captureConversationLearning(workspaceId, conversation!.id, stages.cleanTranscript, analysis);

    const updatedConversation = await this.conversationRepository.attachAnalysis(
      conversation!.id,
      analysis as unknown as Record<string, unknown>
    );
    return { conversation: updatedConversation, analysis, tasks: generatedTasks };
  }

  async list(workspaceId: string, query: ConversationListQuery & { employeeId?: string }) {
    return this.conversationRepository.list(workspaceId, query);
  }

  private async createTasksFromAnalysis(
    workspaceId: string,
    employeeId: string,
    customerId: string | undefined,
    analysis: Awaited<ReturnType<AiService["analyzeConversation"]>>
  ) {
    const candidates = [
      ...(analysis.followUps ?? []),
      ...(analysis.reminders ?? []),
      ...(analysis.nextBestActions ?? [])
    ].filter((item) => item?.title);

    const uniqueTitles = new Set<string>();
    const tasks = [];
    for (const item of candidates.slice(0, 6)) {
      const title = item.title.trim();
      if (!this.isActionableTaskTitle(title) || uniqueTitles.has(title.toLowerCase())) continue;
      uniqueTitles.add(title.toLowerCase());

      const dueAt = this.toDateTime(item.dueAt);
      tasks.push(await this.taskService.createTask(workspaceId, {
        customerId,
        assignedEmployeeId: employeeId,
        title,
        description: analysis.summary ? `Generated from conversation analysis: ${analysis.summary}` : undefined,
        dueAt,
        priority: this.toPriority(item.priority),
        source: "ai"
      }));
    }
    return tasks;
  }

  private isActionableTaskTitle(title: string): boolean {
    const normalized = title.trim().toLowerCase();
    if (normalized.length < 3) return false;
    if (/^\d+$/.test(normalized)) return false;
    return !["n/a", "na", "none", "unknown", "null"].includes(normalized);
  }

  private toDateTime(value?: string): string | undefined {
    if (!value) return undefined;
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
  }

  private toPriority(value?: string): "low" | "normal" | "high" | "urgent" {
    if (value === "low" || value === "normal" || value === "high" || value === "urgent") return value;
    return "normal";
  }

  private async captureConversationLearning(
    workspaceId: string,
    conversationId: string,
    _transcript: string,
    analysis: Awaited<ReturnType<AiService["analyzeConversation"]>>
  ): Promise<void> {
    const requirementTypes = (analysis.customerMemoryUpdates ?? [])
      .map((item) => item.memoryType)
      .filter((value, index, all) => value && all.indexOf(value) === index)
      .join("\n");

    const actionLines = (analysis.nextBestActions ?? [])
      .filter((item) => this.isActionableTaskTitle(item.title))
      .map((item) => `- ${item.title}`)
      .join("\n");

    try {
      await this.knowledgeService.createDocument(workspaceId, {
        title: `Conversation Learning - ${conversationId}`,
        sourceType: "employee_learning",
        content: [
          "Reusable sales learning awaiting manager approval.",
          `Language pattern: ${analysis.language}`,
          `Common intent: ${analysis.intent}`,
          `Observed buying stage: ${analysis.buyingStage}`,
          `Conversation sentiment: ${analysis.sentiment}`,
          `Recommended sales response: ${analysis.nextBestAction}`,
          "Requirement categories observed:",
          requirementTypes || "- None",
          "Reusable next best actions:",
          actionLines || "- None",
          "Customer identifiers, contact details, and raw transcript are intentionally excluded."
        ].join("\n"),
        tags: ["conversation", "employee_learning", analysis.language, analysis.intent]
      });
    } catch (error) {
      console.warn("Conversation learning capture failed:", error);
    }
  }
}
