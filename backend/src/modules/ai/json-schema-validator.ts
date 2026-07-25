import type { ZodSchema } from "zod";
import { AppError } from "../../utils/errors.js";

export class JsonSchemaValidator {
  validate<T>(schema: ZodSchema<T>, value: unknown): T {
    const result = schema.safeParse(value);
    if (!result.success) {
      throw new AppError(502, "AI_SCHEMA_VALIDATION_FAILED", "AI response failed schema validation", result.error.flatten());
    }
    return result.data;
  }
}
