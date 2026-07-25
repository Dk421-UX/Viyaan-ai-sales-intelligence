export type RoleCode = "owner" | "admin" | "manager" | "employee" | "viewer" | "developer";

export interface AuthUser {
  id: string;
  email?: string;
}

export interface WorkspaceMembership {
  workspaceId: string;
  employeeId: string;
  role: RoleCode;
  permissions: string[];
}

export interface AuthContext {
  user: AuthUser;
  workspace?: WorkspaceMembership;
  accessToken: string;
  sessionKind?: "supabase" | "employee";
  employeeProfile?: {
    name: string;
    position: string;
    department?: string;
    office?: string;
  };
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
      requestId?: string;
    }
  }
}
