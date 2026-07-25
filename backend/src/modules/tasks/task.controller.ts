import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/api-response.js";
import { UnauthorizedError, BadRequestError } from "../../utils/errors.js";
import { TaskService } from "./task.service.js";

export class TaskController {
  constructor(private readonly taskService = new TaskService()) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    sendSuccess(res, await this.taskService.createTask(workspaceId, req.body), 201);
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    const role = req.auth?.workspace?.role;
    const employeeId = req.auth?.workspace?.employeeId;
    const assignedEmployeeId = role === "employee" ? employeeId : undefined;
    sendSuccess(res, await this.taskService.listTasks(workspaceId, assignedEmployeeId));
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    const id = req.params.id;
    if (!id) throw new BadRequestError("Task id is required");
    sendSuccess(res, await this.taskService.updateTask(workspaceId, id, req.body));
  };
}
