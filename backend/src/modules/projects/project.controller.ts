import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/api-response.js";
import { UnauthorizedError, BadRequestError } from "../../utils/errors.js";
import { uploadDocument as uploadProjectAsset } from "../../utils/storage.js";
import { ProjectService } from "./project.service.js";

export class ProjectController {
  constructor(private readonly projectService = new ProjectService()) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    sendSuccess(res, await this.projectService.createProject(workspaceId, req.body), 201);
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    sendSuccess(res, await this.projectService.listProjects(workspaceId));
  };

  get = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    const id = req.params.id;
    if (!id) throw new BadRequestError("Project id is required");
    const project = await this.projectService.getProjectById(workspaceId, id);
    if (!project) throw new BadRequestError("Project not found");
    sendSuccess(res, project);
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    const id = req.params.id;
    if (!id) throw new BadRequestError("Project id is required");
    sendSuccess(res, await this.projectService.updateProject(workspaceId, id, req.body));
  };

  archive = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    const id = req.params.id;
    if (!id) throw new BadRequestError("Project id is required");
    sendSuccess(res, await this.projectService.archiveProject(workspaceId, id));
  };

  activate = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    const id = req.params.id;
    if (!id) throw new BadRequestError("Project id is required");
    sendSuccess(res, await this.projectService.activateProject(workspaceId, id));
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    const id = req.params.id;
    if (!id) throw new BadRequestError("Project id is required");
    sendSuccess(res, await this.projectService.deleteProject(workspaceId, id));
  };

  uploadDocument = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    const id = req.params.id;
    if (!id) throw new BadRequestError("Project id is required");
    const { documentType } = req.body; // e.g. "Layout Plan", "Brochure", etc.

    if (!req.file) {
      throw new BadRequestError("No document file uploaded");
    }

    try {
      const fileExt = req.file.originalname.split(".").pop()?.toLowerCase();
      let extractedText = "";
      const assetPath = `project-assets/${id}/${Date.now()}-${req.file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const assetUrl = await uploadProjectAsset(req.file.buffer, assetPath, req.file.mimetype || "application/octet-stream");

      if (fileExt === "pdf") {
        const { createRequire } = await import("module");
        const require = createRequire(import.meta.url);
        const pdf = require("pdf-parse");
        const pdfData = await pdf(req.file.buffer);
        extractedText = pdfData.text || "";
      } else if (fileExt === "docx" || fileExt === "doc") {
        const mammoth = await import("mammoth");
        const result = await mammoth.default.extractRawText({ buffer: req.file.buffer });
        extractedText = result.value || "";
      } else if (["txt", "md", "csv", "json"].includes(fileExt || "")) {
        extractedText = req.file.buffer.toString("utf8");
      } else {
        extractedText = "";
      }

      const updatedProject = await this.projectService.processProjectDocument(
        workspaceId,
        id,
        documentType || "Brochure",
        req.file.originalname,
        extractedText.trim(),
        {
          url: assetUrl,
          mimeType: req.file.mimetype,
          size: req.file.size
        }
      );

      sendSuccess(res, updatedProject);
    } catch (err: any) {
      throw new BadRequestError(err.message || "Failed to process project document");
    }
  };

  recommendations = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    const id = req.params.id;
    if (!id) throw new BadRequestError("Project id is required");
    const inventoryNumber = String(req.query.inventoryNumber || req.query.number || "");
    if (!inventoryNumber) throw new BadRequestError("Inventory number is required");
    sendSuccess(res, await this.projectService.recommendInventory(workspaceId, id, inventoryNumber));
  };

  analytics = async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.auth?.workspace?.workspaceId;
    if (!workspaceId) throw new UnauthorizedError();
    const id = req.params.id;
    if (!id) throw new BadRequestError("Project id is required");
    sendSuccess(res, await this.projectService.analytics(workspaceId, id));
  };
}
