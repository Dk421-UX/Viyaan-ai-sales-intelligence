import type { RequestHandler } from "express";
import { sendFailure } from "../utils/api-response.js";

export const notFoundHandler: RequestHandler = (_req, res) => {
  sendFailure(res, 404, "ROUTE_NOT_FOUND", "The requested API route does not exist");
};
