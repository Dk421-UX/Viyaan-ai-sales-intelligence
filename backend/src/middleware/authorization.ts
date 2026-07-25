import type { NextFunction, Request, Response } from "express";
import { ForbiddenError, UnauthorizedError } from "../utils/errors.js";
import type { RoleCode } from "../types/auth.js";

export const roleRank: Record<RoleCode, number> = {
  owner: 60,
  admin: 50,
  manager: 40,
  developer: 30,
  employee: 20,
  viewer: 10
};

export function requirePermission(permission: string) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth?.workspace) return next(new UnauthorizedError());
    const permissions = req.auth.workspace.permissions;
    if (!permissions.includes(permission) && !permissions.includes("*")) {
      return next(new ForbiddenError(`Missing permission: ${permission}`));
    }
    return next();
  };
}

export function requireMinimumRole(role: RoleCode) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth?.workspace) return next(new UnauthorizedError());
    if (roleRank[req.auth.workspace.role] < roleRank[role]) {
      return next(new ForbiddenError(`Role ${role} or higher is required`));
    }
    return next();
  };
}

