import { z } from "zod";

export const websiteIngestionSchema = z.object({
  rootUrl: z.string().url(),
  maxPages: z.number().int().min(1).max(250).optional(),
  dryRun: z.boolean().default(false)
});
