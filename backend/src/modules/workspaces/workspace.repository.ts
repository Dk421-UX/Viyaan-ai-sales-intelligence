import { SupabaseRepository } from "../../repositories/supabase-repository.js";
import type { Workspace } from "./workspace.types.js";
import type { CreateWorkspaceInput } from "./workspace.validators.js";

export class WorkspaceRepository extends SupabaseRepository {
  async create(input: CreateWorkspaceInput): Promise<Workspace> {
    const { data, error } = await this.db.from("workspaces").insert(input).select("*").single<Workspace>();
    this.ensureNoError(error);
    return this.requireData(data);
  }

  async listForUser(userId: string): Promise<Workspace[]> {
    const { data, error } = await this.db
      .from("employee_workspace_roles")
      .select("workspace:workspaces(*)")
      .eq("user_id", userId);
    this.ensureNoError(error);
    return ((data ?? []) as unknown as Array<{ workspace: Workspace }>).map((row) => row.workspace);
  }
}
