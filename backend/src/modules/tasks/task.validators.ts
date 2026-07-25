import { z } from "zod";

export const taskCreateSchema = z.object({
  customerId: z.string().uuid().optional(),
  assignedEmployeeId: z.string().uuid().optional(),
  title: z.string().min(2).max(220),
  description: z.string().max(4000).optional(),
  dueAt: z.string().datetime().optional(),
  priority: z.enum(["low", "normal", "high", "urgent"]).default("normal"),
  source: z.enum(["ai", "manual", "workflow"]).default("ai")
});

export type TaskCreateInput = z.infer<typeof taskCreateSchema>;
