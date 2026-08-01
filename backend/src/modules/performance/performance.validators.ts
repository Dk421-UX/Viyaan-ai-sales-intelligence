import { z } from "zod";

export const createKpiSchema = z.object({
  kpiName: z.string().trim().min(1, "KPI Name is required").max(120),
  description: z.string().trim().optional(),
  category: z.enum(["calls", "meetings", "site_visits", "re_visits", "walk_ins", "drops", "rnr", "bookings", "follow_ups"]),
  targetValue: z.coerce.number().nonnegative("Target value must be zero or positive"),
  weight: z.coerce.number().nonnegative("Weight must be zero or positive"),
  unit: z.enum(["count", "amount", "percentage"]),
  status: z.enum(["active", "inactive"]).default("active"),
  effectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Effective date must be in YYYY-MM-DD format").optional()
});

export const updateKpiSchema = createKpiSchema.partial();

export const submitPerformanceSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format"),
  calls: z.coerce.number().int().nonnegative().default(0),
  meetings: z.coerce.number().int().nonnegative().default(0),
  siteVisits: z.coerce.number().int().nonnegative().default(0),
  reVisits: z.coerce.number().int().nonnegative().default(0),
  rnr: z.coerce.number().int().nonnegative().default(0),
  walkIns: z.coerce.number().int().nonnegative().default(0),
  drops: z.coerce.number().int().nonnegative().default(0),
  bookings: z.coerce.number().int().nonnegative().default(0),
  followUps: z.coerce.number().int().nonnegative().default(0),
  remarks: z.string().trim().optional()
});

export const updatePerformanceSchema = submitPerformanceSchema.partial();

export const performanceQuerySchema = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Start date must be YYYY-MM-DD").optional(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "End date must be YYYY-MM-DD").optional(),
  periodType: z.enum(["daily", "weekly", "monthly", "quarterly", "yearly"]).optional()
});

export type CreateKpiInput = z.infer<typeof createKpiSchema>;
export type UpdateKpiInput = z.infer<typeof updateKpiSchema>;
export type SubmitPerformanceInput = z.infer<typeof submitPerformanceSchema>;
export type UpdatePerformanceInput = z.infer<typeof updatePerformanceSchema>;
