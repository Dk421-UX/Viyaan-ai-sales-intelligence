import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/api-response.js";
import { UnauthorizedError } from "../../utils/errors.js";
import { EmployeeService } from "./employee.service.js";

export class EmployeeController {
  constructor(private readonly employeeService = new EmployeeService()) {}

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
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    const result = await this.employeeService.listEmployees(workspaceId, req.query as never);
    sendSuccess(res, result.items, 200, { total: result.total });
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    const id = req.params.id;
    if (!id) { res.status(400).json({ error: { message: 'Employee id is required' } }); return; }
    // Allow updating status (enable/disable) or profile fields
    const { status, fullName, designation, department, branch, phone } = req.body;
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
    const employee = await this.employeeService.updateEmployeeProfile(workspaceId, id, fields);
    sendSuccess(res, employee, 200);
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    const id = req.params.id;
    if (!id) { res.status(400).json({ error: { message: 'Employee id is required' } }); return; }
    const result = await this.employeeService.deleteEmployee(workspaceId, id);
    sendSuccess(res, result, 200);
  };
}
