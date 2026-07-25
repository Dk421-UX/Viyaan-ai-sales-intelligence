import { z } from "zod";

export const conversationIngestSchema = z.object({
  customerId: z.string().uuid().optional(),
  transcript: z.string().min(1),
  channel: z.enum(["voice", "text", "whatsapp", "email"]).default("voice"),
  occurredAt: z.string().datetime().optional(),
  audioUrl: z.string().url().optional(),
  durationSeconds: z.coerce.number().int().positive().optional(),
  metadata: z.record(z.unknown()).optional()
});

export type ConversationIngestInput = z.infer<typeof conversationIngestSchema>;

export const conversationListQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(50).default(20),
  customerId: z.string().uuid().optional()
});

export type ConversationListQuery = z.infer<typeof conversationListQuerySchema>;
