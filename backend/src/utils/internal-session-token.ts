import crypto from "crypto";
import { env } from "../config/env.js";
import type { RoleCode } from "../types/auth.js";

export const INTERNAL_SESSION_PREFIX = "viyaan-internal.";

export interface InternalSessionPayload {
  userId: string;
  employeeId: string;
  workspaceId: string;
  name: string;
  position: string;
  department?: string;
  office?: string;
  role: RoleCode;
  permissions: string[];
  issuedAt: string;
}

function sessionSecret(): string {
  return env.INTERNAL_SESSION_SECRET || env.SUPABASE_SERVICE_ROLE_KEY;
}

function signPayload(payloadBase64: string): string {
  return crypto.createHmac("sha256", sessionSecret()).update(payloadBase64).digest("base64url");
}

function timingSafeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

function isValidPayload(payload: Partial<InternalSessionPayload>): payload is InternalSessionPayload {
  return Boolean(
    payload.userId &&
      payload.employeeId &&
      payload.workspaceId &&
      payload.name &&
      payload.position &&
      payload.role &&
      payload.issuedAt &&
      Array.isArray(payload.permissions)
  );
}

export function createInternalSessionToken(payload: InternalSessionPayload): string {
  const payloadBase64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = signPayload(payloadBase64);
  return `${INTERNAL_SESSION_PREFIX}${payloadBase64}.${signature}`;
}

export function parseInternalSessionToken(token: string): InternalSessionPayload | null {
  if (!token.startsWith(INTERNAL_SESSION_PREFIX)) return null;

  const tokenBody = token.slice(INTERNAL_SESSION_PREFIX.length);
  const [payloadBase64, signature, ...extraParts] = tokenBody.split(".");
  if (!payloadBase64 || !signature || extraParts.length > 0) return null;

  const expectedSignature = signPayload(payloadBase64);
  if (!timingSafeEqual(signature, expectedSignature)) return null;

  try {
    const payload = JSON.parse(Buffer.from(payloadBase64, "base64url").toString("utf8")) as Partial<InternalSessionPayload>;
    return isValidPayload(payload) ? payload : null;
  } catch {
    return null;
  }
}
