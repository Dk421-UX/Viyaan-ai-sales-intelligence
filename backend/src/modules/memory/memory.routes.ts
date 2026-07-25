import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../middleware/async-handler.js";
import { authenticate } from "../../middleware/auth.js";
import { requirePermission } from "../../middleware/authorization.js";
import { validate } from "../../middleware/validate.js";
import { requireWorkspace } from "../../middleware/workspace.js";
import { MemoryController } from "./memory.controller.js";

export const memoryRouter = Router();
const controller = new MemoryController();
const customerParams = z.object({ customerId: z.string().uuid() });
const searchQuery = z.object({ q: z.string().min(1).max(160) });

memoryRouter.use(authenticate, requireWorkspace);
memoryRouter.get(
  "/customers/:customerId/timeline",
  validate({ params: customerParams }),
  requirePermission("customers:read"),
  asyncHandler(controller.timeline)
);
memoryRouter.get(
  "/customers/:customerId/search",
  validate({ params: customerParams, query: searchQuery }),
  requirePermission("customers:read"),
  asyncHandler(controller.search)
);
