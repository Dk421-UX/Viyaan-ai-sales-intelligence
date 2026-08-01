import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/api-response.js";
import { UnauthorizedError } from "../../utils/errors.js";
import { CustomerService } from "./customer.service.js";
import { AgmTeamService } from "../agm-teams/agm-teams.service.js";

export class CustomerController {
  constructor(
    private readonly customerService = new CustomerService(),
    private readonly agmTeamService = new AgmTeamService()
  ) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const workspace = req.auth?.workspace;
    if (!workspace?.workspaceId) throw new UnauthorizedError();
    const workspaceId = workspace.workspaceId;
    const body = { ...req.body };
    if (workspace.role === "employee") {
      body.assignedEmployeeId = workspace.employeeId;
    }
    const customer = await this.customerService.createCustomer(workspaceId, body);
    sendSuccess(res, customer, 201);
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const workspace = req.auth?.workspace;
    if (!workspace?.workspaceId) throw new UnauthorizedError();
    const workspaceId = workspace.workspaceId;
    const query = { ...(req.query as any) };
    
    if (workspace.role === "employee") {
      query.assignedEmployeeId = workspace.employeeId;
    } else if (workspace.role === "manager") {
      const agmTeamId = await this.agmTeamService.getTeamIdByManagerId(workspaceId, workspace.employeeId);
      if (agmTeamId) {
        query.agmTeamId = agmTeamId;
      } else {
        query.agmTeamId = "00000000-0000-0000-0000-000000000000";
      }
    }

    const result = await this.customerService.listCustomers(workspaceId, query);
    sendSuccess(res, result.items, 200, { total: result.total });
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const workspace = req.auth?.workspace;
    if (!workspace?.workspaceId) throw new UnauthorizedError();
    const workspaceId = workspace.workspaceId;
    const customerId = req.params.customerId;
    if (workspace.role === "employee") {
      const customer = await this.customerService.getCustomerById(workspaceId, customerId!);
      if (!customer || customer.assigned_employee_id !== workspace.employeeId) {
        res.status(403).json({ error: { message: "Access denied: this customer is not assigned to you" } });
        return;
      }
    }
    const customer = await this.customerService.updateCustomer(workspaceId, customerId!, req.body);
    sendSuccess(res, customer, 200);
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const workspace = req.auth?.workspace;
    if (!workspace?.workspaceId) throw new UnauthorizedError();
    const workspaceId = workspace.workspaceId;
    const customerId = req.params.customerId;
    const customer = await this.customerService.getCustomerById(workspaceId, customerId!);
    if (!customer) {
      res.status(404).json({ error: { message: "Customer not found" } });
      return;
    }
    if (workspace.role === "employee" && customer.assigned_employee_id !== workspace.employeeId) {
      res.status(403).json({ error: { message: "Access denied: this customer is not assigned to you" } });
      return;
    }
    sendSuccess(res, customer, 200);
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    const workspace = req.auth?.workspace;
    if (!workspace?.workspaceId) throw new UnauthorizedError();
    const workspaceId = workspace.workspaceId;
    const customerId = req.params.customerId;
    // Only admins/managers can delete customers
    if (workspace.role === "employee") {
      res.status(403).json({ error: { message: "Only admins can delete customer records" } });
      return;
    }
    const customer = await this.customerService.deleteCustomer(workspaceId, customerId!);
    sendSuccess(res, customer, 200);
  };
}
