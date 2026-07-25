import type { ErrorRequestHandler } from "express";
import { logger } from "../config/logger.js";
import { AppError } from "../utils/errors.js";
import { sendFailure } from "../utils/api-response.js";

export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  if (error instanceof AppError) {
    logger.warn({ err: error, requestId: req.requestId }, "Handled API error");
    sendFailure(res, error.statusCode, error.code, error.message, error.details);
    return;
  }

  // Log full error details server-side (never expose to client)
  logger.error(
    { err: error, requestId: req.requestId, stack: error?.stack },
    "Unhandled API error"
  );

  // Use the error message in development for easier debugging;
  // fall back to generic message in production to avoid leaking internals.
  const isDev = process.env.NODE_ENV !== "production";
  const clientMessage = isDev && error?.message
    ? error.message
    : "An unexpected error occurred. Please try again or contact support.";

  sendFailure(res, 500, "INTERNAL_SERVER_ERROR", clientMessage);
};
