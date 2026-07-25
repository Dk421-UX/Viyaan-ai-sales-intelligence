import { env } from "../../../config/env.js";
import { AppError } from "../../../utils/errors.js";
import type { AiProvider, AiPromptRequest, AiProviderResponse } from "./ai-provider.js";
import { Groq } from "groq-sdk";

export class GroqProvider implements AiProvider {
  readonly name = "groq";
  private groqClient: Groq | null = null;

  private getClient(): Groq {
    if (!env.GROQ_API_KEY) {
      throw new AppError(503, "AI_PROVIDER_NOT_CONFIGURED", "Groq API key is not configured");
    }
    if (!this.groqClient) {
      this.groqClient = new Groq({
        apiKey: env.GROQ_API_KEY,
        timeout: 25000   // 25 s hard timeout per request
      });
    }
    return this.groqClient;
  }

  async generate(request: AiPromptRequest): Promise<AiProviderResponse> {
    const groq = this.getClient();
    const startedAt = Date.now();
    
    try {
      // Truncate very large payloads to stay within Groq token limits
      const userContent = request.user.length > 12000
        ? request.user.slice(0, 12000) + "\n[...truncated for length...]"
        : request.user;

      const response = await groq.chat.completions.create({
        model: env.GROQ_MODEL,
        messages: [
          { role: "system", content: request.system },
          { role: "user", content: userContent }
        ],
        response_format: { type: "json_object" },
        temperature: 0.1
      });

      const text = response.choices?.[0]?.message?.content;
      if (typeof text !== "string") {
        throw new AppError(502, "AI_PROVIDER_EMPTY_RESPONSE", "Groq provider returned an empty response");
      }

      return { text, raw: response, latencyMs: Date.now() - startedAt };
    } catch (err: any) {
      if (err instanceof AppError) throw err;
      // Map Groq network/timeout/rate-limit errors to 503
      const isTimeout = err?.code === 'ETIMEDOUT' || err?.code === 'ECONNABORTED' || /timeout/i.test(err?.message ?? '');
      const isRateLimit = err?.status === 429 || /rate.?limit/i.test(err?.message ?? '');
      const status = isRateLimit ? 429 : 503;
      throw new AppError(
        status,
        isRateLimit ? "AI_RATE_LIMIT" : (isTimeout ? "AI_TIMEOUT" : "AI_PROVIDER_ERROR"),
        isRateLimit
          ? "AI service is temporarily rate-limited. Please try again in a moment."
          : (isTimeout ? "AI analysis timed out. Please try again with a shorter transcript."
          : (err.message || "AI provider request failed"))
      );
    }
  }

  async checkHealth(): Promise<{ ok: boolean; error?: string }> {
    if (!env.GROQ_API_KEY) {
      return { ok: false, error: "Groq API key is not configured" };
    }
    try {
      const groq = new Groq({ apiKey: env.GROQ_API_KEY });
      await groq.chat.completions.create({
        model: env.GROQ_MODEL || "llama-3.1-8b-instant",
        messages: [
          { role: "user", content: "ping" }
        ],
        max_tokens: 2
      });
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err.message || "Request timed out or failed" };
    }
  }
}

