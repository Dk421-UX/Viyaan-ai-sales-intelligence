import { z } from "zod";

export const knowledgeApprovalSchema = z.object({
  status: z.enum(["approved", "rejected"])
});

export const knowledgeListQuerySchema = z.object({
  search: z.string().max(200).optional(),
  status: z.enum(["all", "approved", "pending", "rejected"]).default("all"),
  pageSize: z.coerce.number().int().min(1).max(100).default(25)
});

export const knowledgeDocumentCreateSchema = z.object({
  title: z.string().min(2).max(240),
  sourceType: z.enum(["website", "admin_note", "upload", "employee_learning", "ai_generated"]),
  projectId: z.string().uuid().optional(),
  content: z.string().min(1),
  tags: z.array(z.string().max(60)).default([])
});

export type KnowledgeApprovalInput = z.infer<typeof knowledgeApprovalSchema>;
export type KnowledgeListQuery = z.infer<typeof knowledgeListQuerySchema>;
export type KnowledgeDocumentCreateInput = z.infer<typeof knowledgeDocumentCreateSchema>;
