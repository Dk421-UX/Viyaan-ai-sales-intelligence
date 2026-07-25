import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/api-response.js";
import { UnauthorizedError } from "../../utils/errors.js";
import { AiService } from "./ai.service.js";

export class AiController {
  constructor(private readonly aiService = new AiService()) {}

  analyze = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    const result = await this.aiService.analyzeConversation(workspaceId, req.body.transcript, req.body.context ?? {});
    sendSuccess(res, result);
  };
}
