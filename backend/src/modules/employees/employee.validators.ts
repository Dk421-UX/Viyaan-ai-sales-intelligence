import { z } from "zod";

export const employeeCreateSchema = z.object({
  userId: z.string().uuid().optional(),
  fullName: z.string().min(2).max(160),
  email: z.string().email(),
  phone: z.string().max(40).optional(),
  roleCode: z.enum(["owner", "admin", "manager", "employee", "viewer", "developer"]).default("employee")
});

export const employeeListQuerySchema = z.object({
  search: z.string().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25)
});

export const employeeSessionSchema = z.object({
  name: z.string().trim().min(2).max(160),
  position: z.string().trim().min(2).max(80),
  department: z.string().trim().max(80).optional(),
  office: z.string().trim().max(120).optional(),
  deviceId: z.string().trim().max(120).optional(),
  employeeId: z.string().uuid().optional(),
  forceCreate: z.boolean().optional()
});

export type EmployeeCreateInput = z.infer<typeof employeeCreateSchema>;
export type EmployeeListQuery = z.infer<typeof employeeListQuerySchema>;
export type EmployeeSessionInput = z.infer<typeof employeeSessionSchema>;
