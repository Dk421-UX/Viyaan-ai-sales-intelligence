import { Router } from "express";
import { asyncHandler } from "../../middleware/async-handler.js";
import { authenticate } from "../../middleware/auth.js";
import { requirePermission } from "../../middleware/authorization.js";
import { requireWorkspace } from "../../middleware/workspace.js";
import { validate } from "../../middleware/validate.js";
import { ProjectController } from "./project.controller.js";
import { projectCreateSchema, projectUpdateSchema } from "./project.validators.js";
import multer from "multer";

export const projectRouter = Router();
const controller = new ProjectController();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 } // 15MB limit
});

projectRouter.use(authenticate, requireWorkspace);
projectRouter.get("/", requirePermission("projects:read"), asyncHandler(controller.list));
projectRouter.post("/", validate({ body: projectCreateSchema }), requirePermission("projects:write"), asyncHandler(controller.create));

projectRouter.get("/:id", requirePermission("projects:read"), asyncHandler(controller.get));
projectRouter.get("/:id/analytics", requirePermission("projects:read"), asyncHandler(controller.analytics));
projectRouter.get("/:id/inventory/recommendations", requirePermission("projects:read"), asyncHandler(controller.recommendations));
projectRouter.patch("/:id", validate({ body: projectUpdateSchema }), requirePermission("projects:write"), asyncHandler(controller.update));
projectRouter.post("/:id/documents", upload.single("document"), requirePermission("projects:write"), asyncHandler(controller.uploadDocument));
projectRouter.patch("/:id/archive", requirePermission("projects:write"), asyncHandler(controller.archive));
projectRouter.patch("/:id/activate", requirePermission("projects:write"), asyncHandler(controller.activate));
projectRouter.delete("/:id", requirePermission("projects:write"), asyncHandler(controller.remove));
