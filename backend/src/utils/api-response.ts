import type { Response } from "express";
import type { ApiFailure, ApiSuccess } from "../types/api.js";

export function sendSuccess<T>(res: Response, data: T, status = 200, meta?: Record<string, unknown>): void {
  const body: ApiSuccess<T> = meta ? { ok: true, data, meta } : { ok: true, data };
  res.status(status).json(body);
}

export function sendFailure(
  res: Response,
  status: number,
  code: string,
  message: string,
  details?: unknown
): void {
  const body: ApiFailure = {
    ok: false,
    error: details === undefined ? { code, message } : { code, message, details }
  };
  res.status(status).json(body);
}
