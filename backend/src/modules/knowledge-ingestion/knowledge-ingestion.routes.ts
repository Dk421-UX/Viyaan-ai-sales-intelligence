import { Router } from "express";
import { asyncHandler } from "../../middleware/async-handler.js";
import { authenticate } from "../../middleware/auth.js";
import { requirePermission } from "../../middleware/authorization.js";
import { validate } from "../../middleware/validate.js";
import { requireWorkspace } from "../../middleware/workspace.js";
import { KnowledgeIngestionController } from "./knowledge-ingestion.controller.js";
import { websiteIngestionSchema } from "./knowledge-ingestion.validators.js";

export const knowledgeIngestionRouter = Router();
const controller = new KnowledgeIngestionController();

knowledgeIngestionRouter.use(authenticate, requireWorkspace);
knowledgeIngestionRouter.post(
  "/website",
  validate({ body: websiteIngestionSchema }),
  requirePermission("knowledge:write"),
  asyncHandler(controller.ingestWebsite)
);
