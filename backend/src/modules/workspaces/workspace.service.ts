import { WorkspaceRepository } from "./workspace.repository.js";
import type { CreateWorkspaceInput } from "./workspace.validators.js";

export class WorkspaceService {
  constructor(private readonly workspaceRepository = new WorkspaceRepository()) {}

  createWorkspace(input: CreateWorkspaceInput) {
    return this.workspaceRepository.create(input);
  }

  listUserWorkspaces(userId: string) {
    return this.workspaceRepository.listForUser(userId);
  }
}
