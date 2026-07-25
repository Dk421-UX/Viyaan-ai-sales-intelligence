import { Router } from "express";
import { asyncHandler } from "../../middleware/async-handler.js";
import { authenticate } from "../../middleware/auth.js";
import { requirePermission } from "../../middleware/authorization.js";
import { requireWorkspace } from "../../middleware/workspace.js";
import { validate } from "../../middleware/validate.js";
import { AiController } from "./ai.controller.js";
import { analyzeConversationSchema } from "./ai.validators.js";

export const aiRouter = Router();
const controller = new AiController();

aiRouter.use(authenticate, requireWorkspace);
aiRouter.post(
  "/conversation-analysis",
  validate({ body: analyzeConversationSchema }),
  requirePermission("ai:use"),
  asyncHandler(controller.analyze)
);
