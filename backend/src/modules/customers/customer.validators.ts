import { z } from "zod";

export const customerCreateSchema = z.object({
  displayName: z.string().min(2).max(180),
  phone: z.string().max(40).optional(),
  email: z.string().email().optional(),
  source: z.string().max(80).optional(),
  assignedEmployeeId: z.string().uuid().optional(),
  metadata: z.record(z.any()).optional(),
  interestedProjects: z.array(z.string()).optional(),
  force: z.boolean().optional()
});

export const customerListQuerySchema = z.object({
  search: z.string().max(120).optional(),
  buyingStage: z.string().max(80).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25)
});

export type CustomerCreateInput = z.infer<typeof customerCreateSchema>;
export type CustomerListQuery = z.infer<typeof customerListQuerySchema>;

export const customerUpdateSchema = z.object({
  displayName: z.string().min(2).max(180).optional(),
  phone: z.string().max(40).optional(),
  email: z.string().email().optional(),
  source: z.string().max(80).optional(),
  buyingStage: z.string().max(80).optional(),
  assignedEmployeeId: z.string().uuid().optional(),
  metadata: z.record(z.any()).optional(),
  interestedProjects: z.array(z.string()).optional()
});

export type CustomerUpdateInput = z.infer<typeof customerUpdateSchema>;
