import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../middleware/async-handler.js";
import { authenticate } from "../../middleware/auth.js";
import { requirePermission } from "../../middleware/authorization.js";
import { requireWorkspace } from "../../middleware/workspace.js";
import { validate } from "../../middleware/validate.js";
import { CustomerController } from "./customer.controller.js";
import { customerCreateSchema, customerListQuerySchema, customerUpdateSchema } from "./customer.validators.js";

export const customerRouter = Router();
const controller = new CustomerController();

const customerParams = z.object({ customerId: z.string().uuid() });

customerRouter.use(authenticate, requireWorkspace);
customerRouter.get("/", validate({ query: customerListQuerySchema }), requirePermission("customers:read"), asyncHandler(controller.list));
customerRouter.post("/", validate({ body: customerCreateSchema }), requirePermission("customers:write"), asyncHandler(controller.create));
customerRouter.get("/:customerId", validate({ params: customerParams }), requirePermission("customers:read"), asyncHandler(controller.getById));
customerRouter.patch("/:customerId", validate({ params: customerParams, body: customerUpdateSchema }), requirePermission("customers:write"), asyncHandler(controller.update));
customerRouter.delete("/:customerId", validate({ params: customerParams }), requirePermission("customers:write"), asyncHandler(controller.remove));
