import { z } from "zod";

export const analyzeConversationSchema = z.object({
  transcript: z.string().min(1),
  context: z.record(z.unknown()).optional()
});
