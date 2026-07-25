import { env } from "../../config/env.js";
import { AppError } from "../../utils/errors.js";

export class RetryPolicy {
  constructor(private readonly maxRetries = env.AI_MAX_RETRIES) {}

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      try {
        return await operation();
      } catch (error) {
        lastError = error;
        
        if (error instanceof AppError) {
          const status = error.statusCode;
          // Do not retry 4xx errors except 429 (rate limit)
          if (status >= 400 && status < 500 && status !== 429) {
            throw error;
          }
        }
        
        if (attempt < this.maxRetries) {
          await new Promise((resolve) => setTimeout(resolve, 100 * 2 ** attempt));
        }
      }
    }
    throw lastError;
  }
}

