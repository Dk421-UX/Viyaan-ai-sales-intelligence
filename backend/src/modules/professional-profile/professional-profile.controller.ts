import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/api-response.js";
import { UnauthorizedError } from "../../utils/errors.js";
import { ProfessionalProfileService } from "./professional-profile.service.js";

export class ProfessionalProfileController {
  constructor(private readonly service = new ProfessionalProfileService()) {}

  private getAuthContext(req: Request) {
    const workspaceId = req.auth?.workspace?.workspaceId;
    const employeeId = req.auth?.workspace?.employeeId;
    const role = req.auth?.workspace?.role;
    if (!workspaceId || !employeeId || !role) throw new UnauthorizedError();
    return { workspaceId, employeeId, role };
  }

  status = async (req: Request, res: Response): Promise<void> => {
    const { workspaceId, employeeId, role } = this.getAuthContext(req);
    const status = await this.service.getStatus(workspaceId, employeeId, role, req.params.employeeId);
    sendSuccess(res, status);
  };

  get = async (req: Request, res: Response): Promise<void> => {
    const { workspaceId, employeeId, role } = this.getAuthContext(req);
    const profile = await this.service.getProfile(workspaceId, employeeId, role, req.params.employeeId);
    sendSuccess(res, profile);
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const { workspaceId, employeeId, role } = this.getAuthContext(req);
    const profile = await this.service.createProfile(workspaceId, employeeId, role, req.body);
    sendSuccess(res, profile, 201);
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const { workspaceId, employeeId, role } = this.getAuthContext(req);
    const profile = await this.service.updateProfile(workspaceId, employeeId, role, req.body, req.params.employeeId);
    sendSuccess(res, profile);
  };
}
