import { Router } from "express";
import { asyncHandler } from "../../middleware/async-handler.js";
import { authenticate } from "../../middleware/auth.js";
import { requirePermission } from "../../middleware/authorization.js";
import { requireWorkspace } from "../../middleware/workspace.js";
import { validate } from "../../middleware/validate.js";
import { CustomerPulseController } from "./customer-pulse.controller.js";
import {
  createCustomerPulseSessionSchema,
  customerPulseCustomerParamsSchema,
  customerPulseTokenParamsSchema,
  submitCustomerPulseSchema
} from "./customer-pulse.validators.js";

export const customerPulseRouter = Router();
const controller = new CustomerPulseController();

customerPulseRouter.post(
  "/session",
  authenticate,
  requireWorkspace,
  requirePermission("customers:write"),
  validate({ body: createCustomerPulseSessionSchema }),
  asyncHandler(controller.createSession)
);

customerPulseRouter.get(
  "/customer/:customerId",
  authenticate,
  requireWorkspace,
  requirePermission("customers:read"),
  validate({ params: customerPulseCustomerParamsSchema }),
  asyncHandler(controller.getLatestSubmission)
);

customerPulseRouter.get(
  "/:token",
  validate({ params: customerPulseTokenParamsSchema }),
  asyncHandler(controller.getPublicForm)
);

customerPulseRouter.post(
  "/:token/submit",
  validate({ params: customerPulseTokenParamsSchema, body: submitCustomerPulseSchema }),
  asyncHandler(controller.submit)
);
