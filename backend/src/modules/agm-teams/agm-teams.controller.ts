import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/api-response.js";
import { UnauthorizedError } from "../../utils/errors.js";
import { AgmTeamService } from "./agm-teams.service.js";

export class AgmTeamsController {
  constructor(public readonly service = new AgmTeamService()) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const workspace = req.auth?.workspace;
    if (!workspace) throw new UnauthorizedError();
    
    const team = await this.service.createTeam(workspace.workspaceId, workspace.employeeId, req.body);
    sendSuccess(res, team, 201);
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const workspace = req.auth?.workspace;
    if (!workspace) throw new UnauthorizedError();
    
    const teamId = req.params.id;
    if (!teamId) {
      res.status(400).json({ error: { message: "Team ID is required" } });
      return;
    }

    const team = await this.service.updateTeam(workspace.workspaceId, teamId, workspace.employeeId, req.body);
    sendSuccess(res, team, 200);
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const workspace = req.auth?.workspace;
    if (!workspace) throw new UnauthorizedError();

    const teams = await this.service.listTeams(workspace.workspaceId);
    sendSuccess(res, teams, 200);
  };

  getAvailableAgms = async (req: Request, res: Response): Promise<void> => {
    const workspace = req.auth?.workspace;
    if (!workspace) throw new UnauthorizedError();

    const excludeTeamId = req.query.excludeTeamId as string | undefined;
    const agms = await this.service.getAvailableAgms(workspace.workspaceId, excludeTeamId);
    sendSuccess(res, agms, 200);
  };

  assignEmployee = async (req: Request, res: Response): Promise<void> => {
    const workspace = req.auth?.workspace;
    if (!workspace) throw new UnauthorizedError();

    const { employeeId, teamId } = req.body;
    const result = await this.service.assignEmployee(
      workspace.workspaceId,
      workspace.employeeId,
      workspace.role,
      employeeId,
      teamId
    );
    sendSuccess(res, result, 200);
  };

  transferEmployee = async (req: Request, res: Response): Promise<void> => {
    const workspace = req.auth?.workspace;
    if (!workspace) throw new UnauthorizedError();

    const { employeeId, teamId } = req.body;
    const result = await this.service.transferEmployee(
      workspace.workspaceId,
      workspace.role,
      employeeId,
      teamId
    );
    sendSuccess(res, result, 200);
  };

  myTeam = async (req: Request, res: Response): Promise<void> => {
    const workspace = req.auth?.workspace;
    if (!workspace) throw new UnauthorizedError();

    // If manager, check if they manage a team, otherwise check what team they belong to.
    let team = null;
    if (workspace.role === "manager") {
      const managedTeamId = await this.service.getTeamIdByManagerId(workspace.workspaceId, workspace.employeeId);
      if (managedTeamId) {
        team = await this.service.getTeam(workspace.workspaceId, managedTeamId);
      }
    } else {
      team = await this.service.getEmployeeTeam(workspace.workspaceId, workspace.employeeId);
    }

    sendSuccess(res, team, 200);
  };

  members = async (req: Request, res: Response): Promise<void> => {
    const workspace = req.auth?.workspace;
    if (!workspace) throw new UnauthorizedError();

    const teamId = req.params.id;
    if (!teamId) {
      res.status(400).json({ error: { message: "Team ID is required" } });
      return;
    }

    const members = await this.service.getTeamMembers(
      workspace.workspaceId,
      workspace.employeeId,
      workspace.role,
      teamId
    );
    sendSuccess(res, members, 200);
  };
}
