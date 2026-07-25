import { z } from "zod";

export const signInSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8)
});

export const refreshSessionSchema = z.object({
  refreshToken: z.string().min(1)
});

export type SignInInput = z.infer<typeof signInSchema>;
export type RefreshSessionInput = z.infer<typeof refreshSessionSchema>;
