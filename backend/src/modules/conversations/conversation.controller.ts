import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/api-response.js";
import { UnauthorizedError } from "../../utils/errors.js";
import { ConversationService } from "./conversation.service.js";
import { AgmTeamService } from "../agm-teams/agm-teams.service.js";

export class ConversationController {
  constructor(
    private readonly conversationService = new ConversationService(),
    private readonly agmTeamService = new AgmTeamService()
  ) {}

  ingest = async (req: Request, res: Response): Promise<void> => {
    const membership = req.auth?.workspace;
    if (!membership) throw new UnauthorizedError();
    const result = await this.conversationService.ingest(
      membership.workspaceId, 
      membership.employeeId, 
      req.body,
      req.auth?.employeeProfile
    );
    sendSuccess(res, result, 201);
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const membership = req.auth?.workspace;
    if (!membership) throw new UnauthorizedError();
    const query = { ...(req.query as any) };
    
    if (membership.role === "employee") {
      query.employeeId = membership.employeeId;
    } else if (membership.role === "manager") {
      const agmTeamId = await this.agmTeamService.getTeamIdByManagerId(membership.workspaceId, membership.employeeId);
      if (agmTeamId) {
        query.agmTeamId = agmTeamId;
      } else {
        query.agmTeamId = "00000000-0000-0000-0000-000000000000";
      }
    }

    const result = await this.conversationService.list(membership.workspaceId, query);
    sendSuccess(res, result.items, 200, { total: result.total });
  };
}
