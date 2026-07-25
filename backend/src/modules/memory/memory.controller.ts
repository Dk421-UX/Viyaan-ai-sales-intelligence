import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/api-response.js";
import { AppError, UnauthorizedError } from "../../utils/errors.js";
import { MemoryMergeService } from "./memory-merge.service.js";

export class MemoryController {
  constructor(private readonly memoryService = new MemoryMergeService()) {}

  timeline = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    const customerId = req.params.customerId;
    if (!customerId) throw new AppError(400, "CUSTOMER_ID_REQUIRED", "Customer id is required");
    sendSuccess(res, await this.memoryService.timeline(workspaceId, customerId));
  };

  search = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    const customerId = req.params.customerId;
    if (!customerId) throw new AppError(400, "CUSTOMER_ID_REQUIRED", "Customer id is required");
    sendSuccess(res, await this.memoryService.search(workspaceId, customerId, String(req.query.q)));
  };
}
