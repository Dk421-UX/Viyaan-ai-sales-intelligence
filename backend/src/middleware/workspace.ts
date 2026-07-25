import type { NextFunction, Request, Response } from "express";
import { supabaseAdmin } from "../config/supabase.js";
import { AppError, ForbiddenError, UnauthorizedError } from "../utils/errors.js";
import type { RoleCode } from "../types/auth.js";
import { roleRank } from "./authorization.js";

interface MembershipRow {
  workspace_id: string;
  employee_id: string;
  role_code: RoleCode;
  permissions: string[] | null;
}

export async function requireWorkspace(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.auth) throw new UnauthorizedError();
    const workspaceId = req.header("x-workspace-id") || req.params.workspaceId;
    if (!workspaceId) throw new ForbiddenError("Workspace context is required");

    if (req.auth.sessionKind === "employee" && req.auth.workspace?.workspaceId === workspaceId) {
      return next();
    }

    const { data, error } = await supabaseAdmin
      .from("employee_workspace_roles")
      .select("workspace_id, employee_id, role_code, permissions")
      .eq("workspace_id", workspaceId)
      .eq("user_id", req.auth.user.id);

    if (error) throw new AppError(503, "WORKSPACE_LOOKUP_FAILED", "Failed to verify workspace membership. Please try again.");
    if (!data || data.length === 0) throw new ForbiddenError("User is not a member of this workspace");

    const rows = data as MembershipRow[];
    const firstRow = rows[0]!;

    // Merge permissions and find highest rank role
    let highestRole: RoleCode = firstRow.role_code;
    let highestRank = roleRank[highestRole] ?? 0;
    const permissionsSet = new Set<string>();

    for (const row of rows) {
      if (row.permissions) {
        for (const p of row.permissions) {
          permissionsSet.add(p);
        }
      }
      const rank = roleRank[row.role_code] ?? 0;
      if (rank > highestRank) {
        highestRank = rank;
        highestRole = row.role_code;
      }
    }

    req.auth!.workspace = {
      workspaceId: firstRow.workspace_id,
      employeeId: firstRow.employee_id,
      role: highestRole,
      permissions: Array.from(permissionsSet)
    };
    next();
  } catch (error) {
    next(error);
  }
}


