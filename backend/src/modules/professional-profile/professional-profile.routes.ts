import { Router } from "express";
import { asyncHandler } from "../../middleware/async-handler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireWorkspace } from "../../middleware/workspace.js";
import { validate } from "../../middleware/validate.js";
import { ProfessionalProfileController } from "./professional-profile.controller.js";
import {
  professionalProfileEmployeeParamsSchema,
  professionalProfilePayloadSchema
} from "./professional-profile.validators.js";

export const professionalProfileRouter = Router();
const controller = new ProfessionalProfileController();

professionalProfileRouter.use(authenticate, requireWorkspace);

professionalProfileRouter.get("/status", asyncHandler(controller.status));
professionalProfileRouter.get("/", asyncHandler(controller.get));
professionalProfileRouter.post("/", validate({ body: professionalProfilePayloadSchema }), asyncHandler(controller.create));
professionalProfileRouter.put("/", validate({ body: professionalProfilePayloadSchema }), asyncHandler(controller.update));

professionalProfileRouter.get(
  "/employees/:employeeId/status",
  validate({ params: professionalProfileEmployeeParamsSchema }),
  asyncHandler(controller.status)
);
professionalProfileRouter.get(
  "/employees/:employeeId",
  validate({ params: professionalProfileEmployeeParamsSchema }),
  asyncHandler(controller.get)
);
professionalProfileRouter.put(
  "/employees/:employeeId",
  validate({ params: professionalProfileEmployeeParamsSchema, body: professionalProfilePayloadSchema }),
  asyncHandler(controller.update)
);
