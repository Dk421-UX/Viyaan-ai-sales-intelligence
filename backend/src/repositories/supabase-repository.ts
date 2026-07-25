import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "../config/supabase.js";
import { AppError } from "../utils/errors.js";

export abstract class SupabaseRepository {
  constructor(protected readonly db: SupabaseClient = supabaseAdmin) {}

  protected ensureNoError(error: unknown, code = "DATABASE_ERROR"): void {
    if (error) {
      console.error("Database operation error:", error);
      throw new AppError(500, code, `A database operation failed: ${JSON.stringify(error)}`);
    }
  }

  protected requireData<T>(data: T | null, code = "DATABASE_EMPTY_RESULT"): T {
    if (data === null) {
      throw new AppError(500, code, "A database operation returned no data");
    }
    return data;
  }
}
