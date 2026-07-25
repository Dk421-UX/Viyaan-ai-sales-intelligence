export interface AiPromptRequest {
  promptName: string;
  promptVersion: string;
  system: string;
  user: string;
  metadata?: Record<string, unknown>;
}

export interface AiProviderResponse {
  text: string;
  raw?: unknown;
  latencyMs: number;
}

export interface AiProvider {
  readonly name: string;
  generate(request: AiPromptRequest): Promise<AiProviderResponse>;
}
