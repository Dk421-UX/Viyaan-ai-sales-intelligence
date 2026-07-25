import { AppError } from "../../utils/errors.js";

export class ResponseParser {
  parseJson<T>(text: string): T {
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new AppError(502, "AI_RESPONSE_PARSE_FAILED", "AI response was not valid JSON");
    }
  }
}
