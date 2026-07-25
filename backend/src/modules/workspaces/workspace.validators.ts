import { z } from "zod";

export const createWorkspaceSchema = z.object({
  name: z.string().min(2).max(120),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).min(2).max(80)
});

export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;
