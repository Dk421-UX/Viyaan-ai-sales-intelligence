import { z } from "zod";

export const projectCreateSchema = z.object({
  name: z.string().min(2).max(180),
  location: z.string().max(180).optional(),
  status: z.enum(["draft", "active", "paused", "archived", "coming_soon"]).default("active"),
  description: z.string().max(4000).optional(),
  projectType: z.string().max(100).optional()
});

export const projectUpdateSchema = z.object({
  name: z.string().min(2).max(180).optional(),
  location: z.string().max(180).optional(),
  status: z.enum(["draft", "active", "paused", "archived", "coming_soon"]).optional(),
  description: z.string().max(4000).optional(),
  structuredData: z.record(z.any()).optional(),
  metadata: z.record(z.any()).optional()
});

export type ProjectCreateInput = z.infer<typeof projectCreateSchema>;
export type ProjectUpdateInput = z.infer<typeof projectUpdateSchema>;
