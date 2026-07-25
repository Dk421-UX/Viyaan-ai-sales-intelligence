import { Router } from "express";
import { asyncHandler } from "../../middleware/async-handler.js";
import { authenticate } from "../../middleware/auth.js";
import { requirePermission } from "../../middleware/authorization.js";
import { requireWorkspace } from "../../middleware/workspace.js";
import { validate } from "../../middleware/validate.js";
import { EmployeeController } from "./employee.controller.js";
import { employeeCreateSchema, employeeListQuerySchema, employeeSessionSchema } from "./employee.validators.js";

export const employeeRouter = Router();
const controller = new EmployeeController();

// Public — no auth required
employeeRouter.post("/session", validate({ body: employeeSessionSchema }), asyncHandler(controller.createSession));

// Protected routes
employeeRouter.use(authenticate, requireWorkspace);
employeeRouter.get("/", validate({ query: employeeListQuerySchema }), requirePermission("employees:read"), asyncHandler(controller.list));
employeeRouter.post("/", validate({ body: employeeCreateSchema }), requirePermission("employees:write"), asyncHandler(controller.create));
employeeRouter.patch("/:id", requirePermission("employees:write"), asyncHandler(controller.update));
employeeRouter.delete("/:id", requirePermission("employees:write"), asyncHandler(controller.remove));
