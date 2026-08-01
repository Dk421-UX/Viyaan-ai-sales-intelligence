import { Router } from "express";
import { asyncHandler } from "../../middleware/async-handler.js";
import { authenticate } from "../../middleware/auth.js";
import { requirePermission } from "../../middleware/authorization.js";
import { requireWorkspace } from "../../middleware/workspace.js";
import { validate } from "../../middleware/validate.js";
import { AgmTeamsController } from "./agm-teams.controller.js";
import { createTeamSchema, updateTeamSchema, assignEmployeeSchema, transferEmployeeSchema } from "./agm-teams.validators.js";
import { sendSuccess } from "../../utils/api-response.js";
import { UnauthorizedError } from "../../utils/errors.js";

export const agmTeamsRouter = Router();
const controller = new AgmTeamsController();

// All routes require authentication and workspace context
agmTeamsRouter.use(authenticate, requireWorkspace);

// Onboarding/General endpoints (no special permission required, standard employees can access)
agmTeamsRouter.get("/public", asyncHandler(async (req, res) => {
  const workspaceId = req.auth?.workspace?.workspaceId;
  if (!workspaceId) throw new UnauthorizedError();
  const teams = await controller.service.listTeams(workspaceId);
  const activeTeams = teams.filter(t => t.status === "active").map(t => ({
    id: t.id,
    teamName: t.teamName
  }));
  sendSuccess(res, activeTeams, 200);
}));

agmTeamsRouter.get("/my-team", asyncHandler(controller.myTeam));
agmTeamsRouter.post("/assign-employee", validate({ body: assignEmployeeSchema }), asyncHandler(controller.assignEmployee));

// Admin/Owner restricted endpoints
agmTeamsRouter.get("/", requirePermission("employees:read"), asyncHandler(controller.list));
agmTeamsRouter.post("/", requirePermission("employees:write"), validate({ body: createTeamSchema }), asyncHandler(controller.create));
agmTeamsRouter.get("/agms/available", requirePermission("employees:read"), asyncHandler(controller.getAvailableAgms));
agmTeamsRouter.put("/:id", requirePermission("employees:write"), validate({ body: updateTeamSchema }), asyncHandler(controller.update));
agmTeamsRouter.get("/:id/members", requirePermission("employees:read"), asyncHandler(controller.members));
agmTeamsRouter.post("/transfer-employee", requirePermission("employees:write"), validate({ body: transferEmployeeSchema }), asyncHandler(controller.transferEmployee));
