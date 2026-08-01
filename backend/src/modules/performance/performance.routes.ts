import { Router } from "express";
import { asyncHandler } from "../../middleware/async-handler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireWorkspace } from "../../middleware/workspace.js";
import { requirePermission, requireMinimumRole } from "../../middleware/authorization.js";
import { PerformanceController } from "./performance.controller.js";

export const performanceRouter = Router();
const controller = new PerformanceController();

// All performance routes require authentication and workspace isolation context
performanceRouter.use(authenticate, requireWorkspace);

// KPI Management (Admin/Owner)
performanceRouter.get("/kpis", asyncHandler(controller.listKpis));
performanceRouter.post("/kpis", requireMinimumRole("admin"), asyncHandler(controller.createKpi));
performanceRouter.put("/kpis/:id", requireMinimumRole("admin"), asyncHandler(controller.updateKpi));
performanceRouter.patch("/kpis/:id/activate", requireMinimumRole("admin"), asyncHandler(controller.activateKpi));
performanceRouter.patch("/kpis/:id/deactivate", requireMinimumRole("admin"), asyncHandler(controller.deactivateKpi));

// Daily Performance Entry (Any Workspace Employee)
performanceRouter.post("/daily", asyncHandler(controller.submitDailyPerformance));
performanceRouter.put("/daily/:id", asyncHandler(controller.updatePerformance));
performanceRouter.get("/employee/:employeeId?", asyncHandler(controller.getEmployeePerformance));
performanceRouter.get("/history", asyncHandler(controller.getPerformanceHistory));

// Dashboard Performance Metrics (AGM / Admin)
performanceRouter.get("/team", requireMinimumRole("manager"), asyncHandler(controller.getTeamPerformance));
performanceRouter.get("/organization", requireMinimumRole("admin"), asyncHandler(controller.getOrganizationPerformance));
