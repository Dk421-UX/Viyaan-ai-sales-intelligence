import { Router } from "express";
import { asyncHandler } from "../../middleware/async-handler.js";
import { authenticate } from "../../middleware/auth.js";
import { requirePermission } from "../../middleware/authorization.js";
import { requireWorkspace } from "../../middleware/workspace.js";
import { validate } from "../../middleware/validate.js";
import { KnowledgeController, knowledgeIdParamSchema, knowledgeSearchQuerySchema } from "./knowledge.controller.js";
import { knowledgeApprovalSchema, knowledgeDocumentCreateSchema, knowledgeListQuerySchema } from "./knowledge.validators.js";

import multer from "multer";
import { uploadDocument } from "../../utils/storage.js";

export const knowledgeRouter = Router();
const controller = new KnowledgeController();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

knowledgeRouter.use(authenticate, requireWorkspace);
knowledgeRouter.get("/search", validate({ query: knowledgeSearchQuerySchema }), requirePermission("knowledge:read"), asyncHandler(controller.search));
knowledgeRouter.get(
  "/documents",
  validate({ query: knowledgeListQuerySchema }),
  requirePermission("knowledge:read"),
  asyncHandler(controller.listDocuments)
);
knowledgeRouter.post(
  "/documents",
  upload.single("document"),
  async (req: any, res, next) => {
    if (req.file) {
      try {
        const fileExt = req.file.originalname.split(".").pop()?.toLowerCase();
        let extractedText = "";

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
        } else {
          extractedText = req.file.buffer.toString("utf8");
        }

        if (!extractedText.trim()) {
          res.status(400).json({ error: { message: "No extractable text was found in this file." } });
          return;
        }

        const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 10)}-${req.file.originalname}`;
        const fileUrl = await uploadDocument(req.file.buffer, fileName, req.file.mimetype);

        req.body.title = req.file.originalname;
        req.body.content = extractedText.trim();
        req.body.sourceType = "upload";
        req.body.tags = ["upload", fileExt || "document"];
      } catch (err) {
        return next(err);
      }
    }
    next();
  },
  validate({ body: knowledgeDocumentCreateSchema }),
  requirePermission("knowledge:write"),
  asyncHandler(controller.createDocument)
);
knowledgeRouter.patch(
  "/documents/:id/approval",
  validate({ params: knowledgeIdParamSchema, body: knowledgeApprovalSchema }),
  requirePermission("knowledge:write"),
  asyncHandler(controller.updateApproval)
);
knowledgeRouter.delete(
  "/documents/:id",
  validate({ params: knowledgeIdParamSchema }),
  requirePermission("knowledge:write"),
  asyncHandler(controller.deleteDocument)
);
