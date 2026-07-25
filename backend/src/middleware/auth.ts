import type { NextFunction, Request, Response } from "express";
import { supabaseAnon } from "../config/supabase.js";
import { UnauthorizedError } from "../utils/errors.js";
import { parseInternalSessionToken } from "../utils/internal-session-token.js";

const tokenCache = new Map<string, { user: { id: string; email?: string }; expiresAt: number }>();
const CACHE_TTL_MS = 30_000; // 30 seconds

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const header = req.header("authorization");
    const token = header?.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : undefined;
    if (!token) throw new UnauthorizedError();

    const internalSession = parseInternalSessionToken(token);
    if (internalSession) {
      // Enforce 12-hour session timeout for employees, and 2-hour timeout for administrators
      const issuedAtTime = new Date(internalSession.issuedAt).getTime();
      if (!Number.isFinite(issuedAtTime) || issuedAtTime > Date.now() + 60_000) {
        throw new UnauthorizedError("Invalid session timestamp. Please log in again.");
      }
      const sessionAgeMs = Date.now() - issuedAtTime;
      const timeoutLimitMs = internalSession.role === "admin" ? 2 * 60 * 60 * 1000 : 12 * 60 * 60 * 1000;
      if (sessionAgeMs > timeoutLimitMs) {
        throw new UnauthorizedError("Session expired. Please log in again.");
      }

      req.auth = {
        accessToken: token,
        sessionKind: "employee",
        user: {
          id: internalSession.userId,
          email: `${internalSession.employeeId}@internal.viyaan.local`
        },
        workspace: {
          workspaceId: internalSession.workspaceId,
          employeeId: internalSession.employeeId,
          role: internalSession.role,
          permissions: internalSession.permissions
        },
        employeeProfile: {
          name: internalSession.name,
          position: internalSession.position,
          ...(internalSession.department ? { department: internalSession.department } : {}),
          ...(internalSession.office ? { office: internalSession.office } : {})
        }
      };
      return next();
    }

    const now = Date.now();
    const cached = tokenCache.get(token);
    if (cached && cached.expiresAt > now) {
      req.auth = {
        accessToken: token,
        sessionKind: "supabase",
        user: cached.user
      };
      return next();
    }

    const { data, error } = await supabaseAnon.auth.getUser(token);
    if (error || !data.user) {
      tokenCache.delete(token);
      throw new UnauthorizedError("Invalid or expired access token");
    }

    const user = data.user.email ? { id: data.user.id, email: data.user.email } : { id: data.user.id };
    tokenCache.set(token, {
      user,
      expiresAt: now + CACHE_TTL_MS
    });

    req.auth = {
      accessToken: token,
      sessionKind: "supabase",
      user
    };
    next();
  } catch (error) {
    next(error);
  }
}
