import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../middleware/async-handler.js";
import { authenticate } from "../../middleware/auth.js";
import { requirePermission } from "../../middleware/authorization.js";
import { requireWorkspace } from "../../middleware/workspace.js";
import { validate } from "../../middleware/validate.js";
import { CustomerController } from "./customer.controller.js";
import { CustomerSalesController } from "./customer-sales.controller.js";
import { customerCreateSchema, customerListQuerySchema, customerUpdateSchema } from "./customer.validators.js";

export const customerRouter = Router();
const controller = new CustomerController();
const salesController = new CustomerSalesController();

const customerParams = z.object({ customerId: z.string().uuid() });

customerRouter.use(authenticate, requireWorkspace);
customerRouter.get("/", validate({ query: customerListQuerySchema }), requirePermission("customers:read"), asyncHandler(controller.list));
customerRouter.post("/", validate({ body: customerCreateSchema }), requirePermission("customers:write"), asyncHandler(controller.create));
customerRouter.get("/:customerId", validate({ params: customerParams }), requirePermission("customers:read"), asyncHandler(controller.getById));
customerRouter.patch("/:customerId", validate({ params: customerParams, body: customerUpdateSchema }), requirePermission("customers:write"), asyncHandler(controller.update));
customerRouter.delete("/:customerId", validate({ params: customerParams }), requirePermission("customers:write"), asyncHandler(controller.remove));

// Customer Interaction & Property Details (Sales Intelligence)
customerRouter.post("/:customerId/interactions", validate({ params: customerParams }), requirePermission("customers:write"), asyncHandler(salesController.submitInteraction));
customerRouter.get("/:customerId/interactions", validate({ params: customerParams }), requirePermission("customers:read"), asyncHandler(salesController.getCustomerSalesHistory));

// Call Tracking
customerRouter.post("/:customerId/calls", validate({ params: customerParams }), requirePermission("customers:write"), asyncHandler(salesController.logCall));

// Site Visit Tracking
customerRouter.post("/:customerId/site-visits", validate({ params: customerParams }), requirePermission("customers:write"), asyncHandler(salesController.logSiteVisit));

// Verification Engine
customerRouter.patch("/calls/:callId/verify", requirePermission("customers:write"), asyncHandler(salesController.verifyCall));
customerRouter.patch("/site-visits/:visitId/verify", requirePermission("customers:write"), asyncHandler(salesController.verifySiteVisit));


