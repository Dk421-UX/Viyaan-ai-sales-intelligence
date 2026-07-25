import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/api-response.js";
import { UnauthorizedError } from "../../utils/errors.js";
import { KnowledgeIngestionService } from "./knowledge-ingestion.service.js";

export class KnowledgeIngestionController {
  constructor(private readonly ingestionService = new KnowledgeIngestionService()) {}

  ingestWebsite = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    const result = await this.ingestionService.ingestWebsite({ workspaceId, ...req.body });
    sendSuccess(res, result, 202);
  };
}
