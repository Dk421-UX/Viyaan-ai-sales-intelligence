import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/api-response.js";
import { UnauthorizedError } from "../../utils/errors.js";
import { EmployeeService } from "./employee.service.js";
import { AgmTeamService } from "../agm-teams/agm-teams.service.js";

export class EmployeeController {
  constructor(
    private readonly employeeService = new EmployeeService(),
    private readonly agmTeamService = new AgmTeamService()
  ) {}

  createSession = async (req: Request, res: Response): Promise<void> => {
    const session = await this.employeeService.createOrLoadEmployeeSession(req.body);
    sendSuccess(res, session, 201);
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    const employee = await this.employeeService.createEmployee(workspaceId, req.body);
    sendSuccess(res, employee, 201);
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const workspace = req.auth?.workspace;
    if (!workspace?.workspaceId) throw new UnauthorizedError();

    const query = { ...(req.query as any) };
    if (workspace.role === "manager") {
      const agmTeamId = await this.agmTeamService.getTeamIdByManagerId(workspace.workspaceId, workspace.employeeId);
      if (agmTeamId) {
        query.agmTeamId = agmTeamId;
      } else {
        query.agmTeamId = "00000000-0000-0000-0000-000000000000";
      }
    }

    const result = await this.employeeService.listEmployees(workspace.workspaceId, query);
    sendSuccess(res, result.items, 200, { total: result.total });
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    const id = req.params.id;
    if (!id) { res.status(400).json({ error: { message: "Employee id is required" } }); return; }
    
    const { status, fullName, designation, department, branch, phone, agmTeamId } = req.body;
    if (status !== undefined) {
      const employee = await this.employeeService.updateEmployeeStatus(workspaceId, id, status);
      sendSuccess(res, employee, 200);
      return;
    }
    const fields: Record<string, any> = {};
    if (fullName !== undefined) fields.full_name = fullName;
    if (designation !== undefined) fields.designation = designation;
    if (department !== undefined) fields.department = department;
    if (branch !== undefined) fields.branch = branch;
    if (phone !== undefined) fields.phone = phone;
    if (agmTeamId !== undefined) fields.agm_team_id = agmTeamId;
    
    const employee = await this.employeeService.updateEmployeeProfile(workspaceId, id, fields);
    sendSuccess(res, employee, 200);
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    const id = req.params.id;
    if (!id) { res.status(400).json({ error: { message: "Employee id is required" } }); return; }
    const result = await this.employeeService.deleteEmployee(workspaceId, id);
    sendSuccess(res, result, 200);
  };
}
