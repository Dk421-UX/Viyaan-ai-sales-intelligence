import { SupabaseRepository } from "../../repositories/supabase-repository.js";
import type { ProjectCreateInput, ProjectUpdateInput } from "./project.validators.js";

export class ProjectRepository extends SupabaseRepository {
  async create(workspaceId: string, input: ProjectCreateInput) {
    const { data, error } = await this.db
      .from("projects")
      .insert({
        workspace_id: workspaceId,
        name: input.name,
        location: input.location ?? null,
        status: input.status,
        description: input.description ?? null,
        project_type: input.projectType ?? null
      })
      .select("*")
      .single();
    this.ensureNoError(error);
    return data;
  }

  async list(workspaceId: string) {
    const { data, error } = await this.db
      .from("projects")
      .select("*")
      .eq("workspace_id", workspaceId)
      .is("deleted_at", null)
      .order("name");
    this.ensureNoError(error);
    return data ?? [];
  }

  async findById(workspaceId: string, id: string) {
    const { data, error } = await this.db
      .from("projects")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle();
    this.ensureNoError(error);
    return data;
  }

  async update(workspaceId: string, id: string, input: ProjectUpdateInput) {
    const updatePayload: Record<string, any> = {};
    if (input.name !== undefined) updatePayload.name = input.name;
    if (input.location !== undefined) updatePayload.location = input.location;
    if (input.status !== undefined) updatePayload.status = input.status;
    if (input.description !== undefined) updatePayload.description = input.description;
    if (input.structuredData !== undefined) updatePayload.structured_data = input.structuredData;
    if (input.metadata !== undefined) updatePayload.metadata = input.metadata;

    const { data, error } = await this.db
      .from("projects")
      .update(updatePayload)
      .eq("workspace_id", workspaceId)
      .eq("id", id)
      .select("*")
      .single();
    this.ensureNoError(error);
    return data;
  }

  async listConversationSignals(workspaceId: string) {
    const { data, error } = await this.db
      .from("conversations")
      .select("id, customer_id, occurred_at, analysis, metadata")
      .eq("workspace_id", workspaceId)
      .is("deleted_at", null)
      .order("occurred_at", { ascending: false })
      .limit(1000);
    this.ensureNoError(error);
    return data ?? [];
  }

  async archive(workspaceId: string, id: string) {
    const { data, error } = await this.db
      .from("projects")
      .update({ status: "archived" })
      .eq("workspace_id", workspaceId)
      .eq("id", id)
      .select("*")
      .single();
    this.ensureNoError(error);
    return data;
  }

  async activate(workspaceId: string, id: string) {
    const { data, error } = await this.db
      .from("projects")
      .update({ status: "active" })
      .eq("workspace_id", workspaceId)
      .eq("id", id)
      .select("*")
      .single();
    this.ensureNoError(error);
    return data;
  }

  async softDelete(workspaceId: string, id: string) {
    const { data, error } = await this.db
      .from("projects")
      .update({ deleted_at: new Date().toISOString() })
      .eq("workspace_id", workspaceId)
      .eq("id", id)
      .select("*")
      .single();
    this.ensureNoError(error);
    return data;
  }
}
