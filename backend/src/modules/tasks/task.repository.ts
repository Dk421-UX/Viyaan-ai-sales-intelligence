import { SupabaseRepository } from "../../repositories/supabase-repository.js";
import type { TaskCreateInput } from "./task.validators.js";

export class TaskRepository extends SupabaseRepository {
  async create(workspaceId: string, input: TaskCreateInput) {
    const { data, error } = await this.db
      .from("tasks")
      .insert({
        workspace_id: workspaceId,
        customer_id: input.customerId ?? null,
        assigned_employee_id: input.assignedEmployeeId ?? null,
        title: input.title,
        description: input.description ?? null,
        due_at: input.dueAt ?? null,
        priority: input.priority,
        source: input.source
      })
      .select("*")
      .single();
    this.ensureNoError(error);
    return data;
  }

  async list(workspaceId: string, assignedEmployeeId?: string) {
    let builder = this.db
      .from("tasks")
      .select("*")
      .eq("workspace_id", workspaceId)
      .is("deleted_at", null)
      .not("title", "in", '("0","1","n/a","N/A","na","NA")');
    if (assignedEmployeeId) {
      builder = builder.eq("assigned_employee_id", assignedEmployeeId);
    }
    const { data, error } = await builder.order("due_at", { ascending: true, nullsFirst: false });
    this.ensureNoError(error);
    return data ?? [];
  }

  async update(workspaceId: string, id: string, input: any) {
    const { data, error } = await this.db
      .from("tasks")
      .update(input)
      .eq("workspace_id", workspaceId)
      .eq("id", id)
      .select("*")
      .single();
    this.ensureNoError(error);
    return data;
  }
}
