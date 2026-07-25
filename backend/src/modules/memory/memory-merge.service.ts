import { CustomerMemoryRepository, type CustomerMemoryUpdate } from "./customer-memory.repository.js";

interface MergeDecision {
  action: "append" | "supersede";
  reason: string;
}

export class MemoryMergeService {
  constructor(private readonly memoryRepository = new CustomerMemoryRepository()) {}

  async merge(workspaceId: string, updates: CustomerMemoryUpdate[]): Promise<void> {
    await Promise.all(
      updates.map(async (update) => {
        const existing = await this.memoryRepository.findActiveByType(workspaceId, update.customerId, update.memoryType);
        const decision = this.decide(existing, update);
        const newVersion = await this.memoryRepository.createVersion(workspaceId, {
          ...update,
          value: {
            value: update.value,
            mergeReason: decision.reason,
            mergedAt: new Date().toISOString()
          }
        });

        if (decision.action === "supersede") {
          await Promise.all(existing.map((record) => this.memoryRepository.supersede(record.id, newVersion.id)));
        }
      })
    );
  }

  timeline(workspaceId: string, customerId: string) {
    return this.memoryRepository.timeline(workspaceId, customerId);
  }

  search(workspaceId: string, customerId: string, query: string) {
    return this.memoryRepository.search(workspaceId, customerId, query);
  }

  private decide(existing: Array<{ value: unknown; confidence: number }>, update: CustomerMemoryUpdate): MergeDecision {
    if (existing.length === 0) return { action: "append", reason: "new_memory_type" };
    const strongest = existing[0];
    if (!strongest) return { action: "append", reason: "new_memory_type" };
    if (update.confidence >= strongest.confidence + 0.15) {
      return { action: "supersede", reason: "higher_confidence_update" };
    }
    if (JSON.stringify(strongest.value) === JSON.stringify(update.value)) {
      return { action: "append", reason: "supporting_source" };
    }
    return { action: "append", reason: "conflicting_or_additional_information" };
  }
}
