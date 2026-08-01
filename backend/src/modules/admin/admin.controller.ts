import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/api-response.js";
import { UnauthorizedError } from "../../utils/errors.js";
import { AdminService } from "./admin.service.js";

export class AdminController {
  constructor(private readonly adminService = new AdminService()) {}

  dashboard = async (req: Request, res: Response): Promise<void> => {
    const workspace = req.auth?.workspace;
    if (!workspace) throw new UnauthorizedError();
    sendSuccess(res, await this.adminService.getDashboard(workspace.workspaceId, workspace.role, workspace.employeeId));
  };

  employees = async (req: Request, res: Response): Promise<void> => {
    const workspace = req.auth?.workspace;
    if (!workspace) throw new UnauthorizedError();
    sendSuccess(
      res,
      await this.adminService.getEmployees(
        workspace.workspaceId,
        workspace.role,
        workspace.employeeId,
        String(req.query.search || "")
      )
    );
  };

  updateEmployee = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    sendSuccess(res, await this.adminService.updateEmployee(workspaceId, req.params.employeeId as string, req.body));
  };

  deleteEmployee = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    sendSuccess(res, await this.adminService.deleteEmployee(workspaceId, req.params.employeeId as string));
  };

  customers = async (req: Request, res: Response): Promise<void> => {
    const workspace = req.auth?.workspace;
    if (!workspace) throw new UnauthorizedError();
    sendSuccess(
      res,
      await this.adminService.getCustomers(
        workspace.workspaceId,
        workspace.role,
        workspace.employeeId,
        String(req.query.search || "")
      )
    );
  };

  deleteCustomer = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    sendSuccess(res, await this.adminService.deleteCustomer(workspaceId, req.params.customerId as string));
  };

  conversations = async (req: Request, res: Response): Promise<void> => {
    const workspace = req.auth?.workspace;
    if (!workspace) throw new UnauthorizedError();
    sendSuccess(
      res,
      await this.adminService.getConversations(
        workspace.workspaceId,
        workspace.role,
        workspace.employeeId,
        String(req.query.search || "")
      )
    );
  };

  deleteConversation = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    sendSuccess(res, await this.adminService.deleteConversation(workspaceId, req.params.conversationId as string));
  };

  aiStatus = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    sendSuccess(res, await this.adminService.getAiStatus(workspaceId));
  };

  auditLogs = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    sendSuccess(res, await this.adminService.getAuditLogs(workspaceId));
  };
}
