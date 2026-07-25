import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/api-response.js";
import { UnauthorizedError } from "../../utils/errors.js";
import { ConversationService } from "./conversation.service.js";

export class ConversationController {
  constructor(private readonly conversationService = new ConversationService()) {}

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
    }
    const result = await this.conversationService.list(membership.workspaceId, query);
    sendSuccess(res, result.items, 200, { total: result.total });
  };
}
