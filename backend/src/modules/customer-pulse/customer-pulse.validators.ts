import { z } from "zod";

export const CUSTOMER_PULSE_TOKEN_TTL_DAYS = 30;

export const customerPulseQuestionTypeSchema = z.enum([
  "rating",
  "text",
  "single_choice",
  "multi_choice",
  "boolean"
]);

export const createCustomerPulseSessionSchema = z.object({
  customerId: z.string().uuid(),
  siteVisitId: z.string().uuid()
});

export const customerPulseTokenParamsSchema = z.object({
  token: z.string().trim().min(24).max(256).regex(/^[A-Za-z0-9_-]+$/)
});

export const customerPulseCustomerParamsSchema = z.object({
  customerId: z.string().uuid()
});

export const customerPulseAnswerSchema = z.object({
  questionKey: z.string().trim().min(1).max(120),
  questionType: customerPulseQuestionTypeSchema,
  answer: z.union([
    z.string().trim().min(1).max(2000),
    z.number(),
    z.boolean(),
    z.array(z.string().trim().min(1).max(200)).min(1).max(20)
  ])
});

export const submitCustomerPulseSchema = z.object({
  answers: z.array(customerPulseAnswerSchema).min(1).max(25)
});

export type CreateCustomerPulseSessionInput = z.infer<typeof createCustomerPulseSessionSchema>;
export type SubmitCustomerPulseInput = z.infer<typeof submitCustomerPulseSchema>;
export type CustomerPulseQuestionType = z.infer<typeof customerPulseQuestionTypeSchema>;
