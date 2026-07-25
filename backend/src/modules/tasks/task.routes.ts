import { Router } from "express";
import { asyncHandler } from "../../middleware/async-handler.js";
import { authenticate } from "../../middleware/auth.js";
import { requirePermission } from "../../middleware/authorization.js";
import { requireWorkspace } from "../../middleware/workspace.js";
import { validate } from "../../middleware/validate.js";
import { TaskController } from "./task.controller.js";
import { taskCreateSchema } from "./task.validators.js";

export const taskRouter = Router();
const controller = new TaskController();

taskRouter.use(authenticate, requireWorkspace);
taskRouter.get("/", requirePermission("tasks:read"), asyncHandler(controller.list));
taskRouter.post("/", validate({ body: taskCreateSchema }), requirePermission("tasks:write"), asyncHandler(controller.create));
taskRouter.patch("/:id", requirePermission("tasks:write"), asyncHandler(controller.update));
