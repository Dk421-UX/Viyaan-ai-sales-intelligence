import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../middleware/async-handler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireMinimumRole } from "../../middleware/authorization.js";
import { requireWorkspace } from "../../middleware/workspace.js";
import { validate } from "../../middleware/validate.js";
import { AdminController } from "./admin.controller.js";

const idParam = z.object({
  employeeId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  conversationId: z.string().uuid().optional()
});

const employeeUpdateSchema = z.object({
  fullName: z.string().min(2).max(160).optional(),
  phone: z.string().max(40).optional(),
  status: z.enum(["active", "invited", "disabled"]).optional(),
  role: z.string().max(80).optional(),
  department: z.string().max(80).optional()
});

export const adminRouter = Router();
const controller = new AdminController();

adminRouter.use(authenticate, requireWorkspace, requireMinimumRole("admin"));

adminRouter.get("/dashboard", asyncHandler(controller.dashboard));
adminRouter.get("/employees", asyncHandler(controller.employees));
adminRouter.patch("/employees/:employeeId", validate({ params: idParam, body: employeeUpdateSchema }), asyncHandler(controller.updateEmployee));
adminRouter.delete("/employees/:employeeId", validate({ params: idParam }), asyncHandler(controller.deleteEmployee));
adminRouter.get("/customers", asyncHandler(controller.customers));
adminRouter.delete("/customers/:customerId", validate({ params: idParam }), asyncHandler(controller.deleteCustomer));
adminRouter.get("/conversations", asyncHandler(controller.conversations));
adminRouter.delete("/conversations/:conversationId", validate({ params: idParam }), asyncHandler(controller.deleteConversation));
adminRouter.get("/ai/status", asyncHandler(controller.aiStatus));
adminRouter.get("/audit-logs", asyncHandler(controller.auditLogs));
