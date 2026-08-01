import type { Request, Response } from "express";
import { sendSuccess, sendFailure } from "../../utils/api-response.js";
import { UnauthorizedError } from "../../utils/errors.js";
import { AgmWorkspaceService } from "./agm-workspace.service.js";
import { z } from "zod";

export class AgmWorkspaceController {
  constructor(private readonly service = new AgmWorkspaceService()) {}

  private getAuthContext(req: Request) {
    const workspaceId = req.auth?.workspace?.workspaceId;
    const employeeId = req.auth?.workspace?.employeeId;
    const role = req.auth?.workspace?.role;
    if (!workspaceId || !employeeId || !role) throw new UnauthorizedError();
    return { workspaceId, employeeId, role };
  }

  dashboard = async (req: Request, res: Response): Promise<void> => {
    const { workspaceId, employeeId, role } = this.getAuthContext(req);
    if (role !== "manager" && role !== "admin" && role !== "owner") {
      res.status(403).json({ error: { message: "Access denied. AGM or Administrator role required." } });
      return;
    }
    const summary = await this.service.getDashboardSummary(workspaceId, employeeId);
    sendSuccess(res, summary);
  };

  teamMembers = async (req: Request, res: Response): Promise<void> => {
    const { workspaceId, employeeId, role } = this.getAuthContext(req);
    if (role !== "manager" && role !== "admin" && role !== "owner") {
      res.status(403).json({ error: { message: "Access denied. AGM or Administrator role required." } });
      return;
    }

    const querySchema = z.object({
      page: z.coerce.number().int().positive().default(1),
      limit: z.coerce.number().int().positive().default(10),
      search: z.string().trim().optional(),
      profileStatus: z.enum(["completed", "pending", "all"]).default("all"),
      sortBy: z.enum(["full_name", "employee_code", "updated_at"]).default("full_name"),
      sortOrder: z.enum(["asc", "desc"]).default("asc")
    });

    const parsed = querySchema.safeParse(req.query);
    if (!parsed.success) {
      sendFailure(res, 400, "VALIDATION_ERROR", "Invalid query parameters.");
      return;
    }

    const result = await this.service.getTeamMembers(workspaceId, employeeId, parsed.data);
    sendSuccess(res, result.items, 200, { total: result.total });
  };

  employeeProfile = async (req: Request, res: Response): Promise<void> => {
    const { workspaceId, employeeId, role } = this.getAuthContext(req);
    if (role !== "manager" && role !== "admin" && role !== "owner") {
      res.status(403).json({ error: { message: "Access denied. AGM or Administrator role required." } });
      return;
    }

    const { employeeId: targetEmployeeId } = req.params;
    if (!targetEmployeeId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(targetEmployeeId)) {
      sendFailure(res, 400, "VALIDATION_ERROR", "Invalid employee ID.");
      return;
    }

    const result = await this.service.getEmployeeProfile(workspaceId, employeeId, targetEmployeeId);
    sendSuccess(res, result);
  };

  teamEntries = async (req: Request, res: Response): Promise<void> => {
    const { workspaceId, employeeId, role } = this.getAuthContext(req);
    if (role !== "manager" && role !== "admin" && role !== "owner") {
      res.status(403).json({ error: { message: "Access denied. AGM or Administrator role required." } });
      return;
    }

    const querySchema = z.object({
      page:      z.coerce.number().int().positive().default(1),
      limit:     z.coerce.number().int().positive().max(100).default(10),
      search:    z.string().trim().optional(),
      memberId:  z.string().uuid().optional(),
      dateFrom:  z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      dateTo:    z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()
    });

    const parsed = querySchema.safeParse(req.query);
    if (!parsed.success) {
      sendFailure(res, 400, "VALIDATION_ERROR", "Invalid query parameters.");
      return;
    }

    const { page, limit, search, memberId, dateFrom, dateTo } = parsed.data;
    const query: { page: number; limit: number; search?: string; memberId?: string; dateFrom?: string; dateTo?: string } = { page, limit };
    if (search !== undefined)   query.search   = search;
    if (memberId !== undefined) query.memberId = memberId;
    if (dateFrom !== undefined) query.dateFrom = dateFrom;
    if (dateTo !== undefined)   query.dateTo   = dateTo;

    const result = await this.service.getTeamEntries(workspaceId, employeeId, query);
    sendSuccess(res, result.items, 200, {
      total:   result.total,
      team:    result.teamName,
      members: result.members
    });
  };
}
