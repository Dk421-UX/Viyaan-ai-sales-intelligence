import { z } from "zod";

export const createTeamSchema = z.object({
  teamName: z.string().trim().min(2, "Team name must be at least 2 characters").max(100),
  assignedAgmUserId: z.string().uuid().nullable().optional(),
  status: z.enum(["active", "inactive"]).default("active")
});

export const updateTeamSchema = z.object({
  teamName: z.string().trim().min(2).max(100).optional(),
  assignedAgmUserId: z.string().uuid().nullable().optional(),
  status: z.enum(["active", "inactive"]).optional()
});

export const assignEmployeeSchema = z.object({
  employeeId: z.string().uuid(),
  teamId: z.string().uuid()
});

export const transferEmployeeSchema = z.object({
  employeeId: z.string().uuid(),
  teamId: z.string().uuid()
});

export type CreateTeamInput = z.infer<typeof createTeamSchema>;
export type UpdateTeamInput = z.infer<typeof updateTeamSchema>;
export type AssignEmployeeInput = z.infer<typeof assignEmployeeSchema>;
export type TransferEmployeeInput = z.infer<typeof transferEmployeeSchema>;
