import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/api-response.js";
import { UnauthorizedError } from "../../utils/errors.js";
import { WorkspaceService } from "./workspace.service.js";

export class WorkspaceController {
  constructor(private readonly workspaceService = new WorkspaceService()) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const workspace = await this.workspaceService.createWorkspace(req.body);
    sendSuccess(res, workspace, 201);
  };

  listMine = async (req: Request, res: Response): Promise<void> => {
    if (!req.auth) throw new UnauthorizedError();
    const workspaces = await this.workspaceService.listUserWorkspaces(req.auth.user.id);
    sendSuccess(res, workspaces);
  };
}
