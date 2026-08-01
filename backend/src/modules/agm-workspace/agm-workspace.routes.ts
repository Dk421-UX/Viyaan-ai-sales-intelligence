import { Router } from "express";
import { asyncHandler } from "../../middleware/async-handler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireWorkspace } from "../../middleware/workspace.js";
import { AgmWorkspaceController } from "./agm-workspace.controller.js";

export const agmWorkspaceRouter = Router();
const controller = new AgmWorkspaceController();

agmWorkspaceRouter.use(authenticate, requireWorkspace);

agmWorkspaceRouter.get("/dashboard", asyncHandler(controller.dashboard));
agmWorkspaceRouter.get("/team-members", asyncHandler(controller.teamMembers));
agmWorkspaceRouter.get("/team-entries", asyncHandler(controller.teamEntries));
agmWorkspaceRouter.get("/employee/:employeeId/profile", asyncHandler(controller.employeeProfile));
