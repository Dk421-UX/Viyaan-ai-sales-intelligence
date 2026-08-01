import type { Request, Response } from "express";
import { PerformanceService } from "./performance.service.js";
import { sendSuccess, sendFailure } from "../../utils/api-response.js";
import { UnauthorizedError, ForbiddenError } from "../../utils/errors.js";
import { createKpiSchema, updateKpiSchema, submitPerformanceSchema, updatePerformanceSchema } from "./performance.validators.js";

export class PerformanceController {
  constructor(private readonly service = new PerformanceService()) {}

  // Helper to extract workspace & auth details
  private getContext(req: Request) {
    const workspaceId = req.auth?.workspace?.workspaceId;
    const employeeId = req.auth?.workspace?.employeeId;
    const role = req.auth?.workspace?.role;
    if (!workspaceId || !employeeId || !role) throw new UnauthorizedError();
    return { workspaceId, employeeId, role };
  }

  // ─── KPI MASTER CONTROLLERS ────────────────────────────────────────────────

  createKpi = async (req: Request, res: Response): Promise<void> => {
    const { workspaceId, role } = this.getContext(req);
    if (role !== "admin" && role !== "owner") {
      throw new ForbiddenError("Only administrators can configure KPIs.");
    }

    const parsed = createKpiSchema.safeParse(req.body);
    if (!parsed.success) {
      sendFailure(res, 400, "VALIDATION_ERROR", "Invalid KPI fields", parsed.error.format());
      return;
    }

    const kpi = await this.service.createKpi(workspaceId, parsed.data);
    sendSuccess(res, kpi, 201);
  };

  updateKpi = async (req: Request, res: Response): Promise<void> => {
    const { workspaceId, role } = this.getContext(req);
    if (role !== "admin" && role !== "owner") {
      throw new ForbiddenError("Only administrators can update KPIs.");
    }

    const parsed = updateKpiSchema.safeParse(req.body);
    if (!parsed.success) {
      sendFailure(res, 400, "VALIDATION_ERROR", "Invalid KPI fields", parsed.error.format());
      return;
    }

    const kpi = await this.service.updateKpi(workspaceId, req.params.id!, parsed.data);
    sendSuccess(res, kpi, 200);
  };

  activateKpi = async (req: Request, res: Response): Promise<void> => {
    const { workspaceId, role } = this.getContext(req);
    if (role !== "admin" && role !== "owner") {
      throw new ForbiddenError("Only administrators can activate KPIs.");
    }

    const kpi = await this.service.activateKpi(workspaceId, req.params.id!);
    sendSuccess(res, kpi, 200);
  };

  deactivateKpi = async (req: Request, res: Response): Promise<void> => {
    const { workspaceId, role } = this.getContext(req);
    if (role !== "admin" && role !== "owner") {
      throw new ForbiddenError("Only administrators can deactivate KPIs.");
    }

    const kpi = await this.service.deactivateKpi(workspaceId, req.params.id!);
    sendSuccess(res, kpi, 200);
  };

  listKpis = async (req: Request, res: Response): Promise<void> => {
    const { workspaceId } = this.getContext(req);
    const kpis = await this.service.getKpis(workspaceId);
    sendSuccess(res, kpis, 200);
  };

  // ─── DAILY PERFORMANCE CONTROLLERS ─────────────────────────────────────────

  submitDailyPerformance = async (req: Request, res: Response): Promise<void> => {
    const { workspaceId, employeeId } = this.getContext(req);

    const parsed = submitPerformanceSchema.safeParse(req.body);
    if (!parsed.success) {
      sendFailure(res, 400, "VALIDATION_ERROR", "Invalid daily performance metrics", parsed.error.format());
      return;
    }

    const entry = await this.service.submitDailyPerformance(workspaceId, employeeId, parsed.data);
    sendSuccess(res, entry, 201);
  };

  updatePerformance = async (req: Request, res: Response): Promise<void> => {
    const { workspaceId, employeeId, role } = this.getContext(req);

    const parsed = updatePerformanceSchema.safeParse(req.body);
    if (!parsed.success) {
      sendFailure(res, 400, "VALIDATION_ERROR", "Invalid update fields", parsed.error.format());
      return;
    }

    const reason = req.body.reason || "Correction";
    const updated = await this.service.updateDailyPerformance(workspaceId, employeeId, req.params.id!, parsed.data, role, employeeId, reason);
    sendSuccess(res, updated, 200);
  };

  getEmployeePerformance = async (req: Request, res: Response): Promise<void> => {
    const { workspaceId, employeeId, role } = this.getContext(req);
    
    // An employee can view their own, AGM can view their team members, Admin can view anyone.
    // Let's resolve the target employee.
    const targetEmployeeId = req.params.employeeId || employeeId;
    if (targetEmployeeId !== employeeId && role !== "admin" && role !== "owner" && role !== "manager") {
      throw new ForbiddenError("You are not authorized to view this employee's performance.");
    }

    const performance = await this.service.getEmployeePerformance(workspaceId, targetEmployeeId);
    sendSuccess(res, performance, 200);
  };

  getPerformanceHistory = async (req: Request, res: Response): Promise<void> => {
    const { workspaceId, employeeId } = this.getContext(req);
    const history = await this.service.getPerformanceHistory(workspaceId, employeeId);
    sendSuccess(res, history, 200);
  };

  // ─── DASHBOARDS CONTROLLERS ────────────────────────────────────────────────

  getTeamPerformance = async (req: Request, res: Response): Promise<void> => {
    const { workspaceId, employeeId, role } = this.getContext(req);
    if (role !== "manager" && role !== "admin" && role !== "owner") {
      throw new ForbiddenError("AGM or Administrator role required to view team performance.");
    }

    const teamPerformance = await this.service.getTeamPerformance(workspaceId, employeeId);
    sendSuccess(res, teamPerformance, 200);
  };

  getOrganizationPerformance = async (req: Request, res: Response): Promise<void> => {
    const { workspaceId, role } = this.getContext(req);
    if (role !== "admin" && role !== "owner") {
      throw new ForbiddenError("Only administrators can view organization performance.");
    }

    const orgPerformance = await this.service.getOrganizationPerformance(workspaceId);
    sendSuccess(res, orgPerformance, 200);
  };
}
