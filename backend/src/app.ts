import path from "path";
import compression from "compression";
import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { errorHandler } from "./middleware/error-handler.js";
import { notFoundHandler } from "./middleware/not-found.js";
import { requestIdMiddleware } from "./middleware/request-id.js";
import { apiRouter } from "./routes/api.router.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.use(requestIdMiddleware);
  app.use(
    pinoHttp({
      logger,
      customProps: (req) => ({ requestId: req.requestId })
    })
  );
  app.use(helmet({ contentSecurityPolicy: false }));
  const allowedOrigins = env.FRONTEND_ORIGIN.split(",").map((origin) => origin.trim()).filter(Boolean);
  app.use(cors({
    origin(origin, callback) {
      // Non-browser clients (health checks, server-to-server) have no Origin header — always allow.
      if (!origin) return callback(null, true);
      // Allow explicitly configured origins.
      if (allowedOrigins.includes(origin)) return callback(null, true);
      // Allow all Vercel preview deployment URLs (dynamic subdomains).
      if (/\.vercel\.app$/.test(origin)) return callback(null, true);
      // In development, allow all origins for easier local testing.
      if (env.NODE_ENV === "development") return callback(null, true);
      return callback(new Error(`Origin '${origin}' is not allowed by CORS`));
    },
    credentials: true
  }));
  app.use(compression());
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: false }));
  app.use(
    rateLimit({
      windowMs: env.RATE_LIMIT_WINDOW_MS,
      max: env.RATE_LIMIT_MAX,
      standardHeaders: true,
      legacyHeaders: false
    })
  );

  app.get("/health", (_req, res) => {
    res.status(200).json({ ok: true, data: { status: "healthy" } });
  });

  app.use(`/api/${env.API_VERSION}`, apiRouter);

  // Serve static files from frontend build
  const distPath = path.join(process.cwd(), "dist");
  app.use(express.static(distPath));
  
  // SPA fallback for routing
  app.get("*", (req, res, next) => {
    if (req.accepts("html")) {
      res.sendFile(path.join(distPath, "index.html"), (err) => {
        if (err) next();
      });
    } else {
      next();
    }
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
