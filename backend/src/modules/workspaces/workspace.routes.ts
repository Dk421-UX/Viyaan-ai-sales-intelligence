import { Router } from "express";
import { asyncHandler } from "../../middleware/async-handler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireMinimumRole } from "../../middleware/authorization.js";
import { requireWorkspace } from "../../middleware/workspace.js";
import { validate } from "../../middleware/validate.js";
import { WorkspaceController } from "./workspace.controller.js";
import { createWorkspaceSchema } from "./workspace.validators.js";

export const workspaceRouter = Router();
const controller = new WorkspaceController();

workspaceRouter.use(authenticate);
workspaceRouter.get("/mine", asyncHandler(controller.listMine));
workspaceRouter.post("/", validate({ body: createWorkspaceSchema }), asyncHandler(controller.create));
workspaceRouter.get(
  "/:workspaceId/admin-check",
  requireWorkspace,
  requireMinimumRole("admin"),
  (_req, res) => res.status(200).json({ ok: true, data: { allowed: true } })
);
