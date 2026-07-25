import type { Request, Response } from "express";
import { z } from "zod";
import { sendSuccess } from "../../utils/api-response.js";
import { UnauthorizedError } from "../../utils/errors.js";
import { KnowledgeService } from "./knowledge.service.js";

export const knowledgeSearchQuerySchema = z.object({ q: z.string().min(1).max(200) });
export const knowledgeIdParamSchema = z.object({ id: z.string().uuid() });

export class KnowledgeController {
  constructor(private readonly knowledgeService = new KnowledgeService()) {}

  listDocuments = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    sendSuccess(res, await this.knowledgeService.listDocuments(workspaceId, req.query as never));
  };

  createDocument = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    sendSuccess(res, await this.knowledgeService.createDocument(workspaceId, req.body), 201);
  };

  search = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    sendSuccess(res, await this.knowledgeService.searchCompanyKnowledge(workspaceId, String(req.query.q)));
  };

  updateApproval = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    const { id } = req.params as { id: string };
    sendSuccess(res, await this.knowledgeService.updateApproval(workspaceId, id, req.body));
  };

  deleteDocument = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    const { id } = req.params as { id: string };
    sendSuccess(res, await this.knowledgeService.deleteDocument(workspaceId, id));
  };
}
