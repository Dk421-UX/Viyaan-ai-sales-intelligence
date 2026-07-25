import { Router } from "express";
import { asyncHandler } from "../../middleware/async-handler.js";
import { authenticate } from "../../middleware/auth.js";
import { requirePermission } from "../../middleware/authorization.js";
import { requireWorkspace } from "../../middleware/workspace.js";
import { validate } from "../../middleware/validate.js";
import { ConversationController } from "./conversation.controller.js";
import { conversationIngestSchema, conversationListQuerySchema } from "./conversation.validators.js";

import multer from "multer";
import { uploadAudio } from "../../utils/storage.js";

export const conversationRouter = Router();
const controller = new ConversationController();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 }
});

conversationRouter.use(authenticate, requireWorkspace);

conversationRouter.post(
  "/ingest",
  upload.fields([
    { name: "audio", maxCount: 1 },
    { name: "document", maxCount: 1 }
  ]),
  async (req: any, res, next) => {
    // 1. Process document upload if present
    const documentFile = req.files?.["document"]?.[0];
    if (documentFile) {
      try {
        const fileExt = documentFile.originalname.split(".").pop()?.toLowerCase();
        let extractedText = "";

        if (fileExt === "pdf") {
          const { createRequire } = await import("module");
          const require = createRequire(import.meta.url);
          const pdf = require("pdf-parse");
          const pdfData = await pdf(documentFile.buffer);
          extractedText = pdfData.text || "";
        } else if (fileExt === "docx") {
          const mammoth = await import("mammoth");
          const result = await mammoth.default.extractRawText({ buffer: documentFile.buffer });
          extractedText = result.value || "";
        } else {
          // Fallback to text string
          extractedText = documentFile.buffer.toString("utf8");
        }

        req.body.transcript = extractedText.trim() || `Uploaded document: ${documentFile.originalname}`;
      } catch (err) {
        return next(err);
      }
    }

    // 2. Process audio upload if present
    const audioFile = req.files?.["audio"]?.[0];
    if (audioFile) {
      try {
        const fileExt = audioFile.originalname.split(".").pop() || "webm";
        const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 10)}.${fileExt}`;
        const audioUrl = await uploadAudio(audioFile.buffer, fileName, audioFile.mimetype);
        req.body.audioUrl = audioUrl;

        if (!req.body.transcript) {
          req.body.transcript = `Audio conversation uploaded. File: ${audioFile.originalname}`;
        }
      } catch (err) {
        return next(err);
      }
    }
    next();
  },
  validate({ body: conversationIngestSchema }),
  requirePermission("conversations:write"),
  asyncHandler(controller.ingest)
);

conversationRouter.get(
  "/",
  validate({ query: conversationListQuerySchema }),
  requirePermission("conversations:read"),
  asyncHandler(controller.list)
);
