import { EmployeeRepository } from "./employee.repository.js";
import type { RoleCode } from "../../types/auth.js";
import type { EmployeeCreateInput, EmployeeListQuery, EmployeeSessionInput } from "./employee.validators.js";
import { createInternalSessionToken, type InternalSessionPayload } from "../../utils/internal-session-token.js";
import { supabaseAdmin } from "../../config/supabase.js";

const EMPLOYEE_SESSION_PERMISSIONS = [
  "workspaces:read",
  "customers:read",
  "customers:write",
  "projects:read",
  "conversations:read",
  "conversations:write",
  "knowledge:read",
  "tasks:read",
  "tasks:write",
  "professional-profile:read",
  "professional-profile:write",
  "ai:use"
];

const MANAGER_SESSION_PERMISSIONS = [
  ...EMPLOYEE_SESSION_PERMISSIONS,
  "employees:read",
  "projects:write",
  "knowledge:write"
];

const ADMIN_SESSION_PERMISSIONS = [
  ...MANAGER_SESSION_PERMISSIONS,
  "admin:read",
  "admin:write",
  "employees:write",
  "workspaces:write"
];

export function resolveRoleFromDesignation(position: string): RoleCode {
  const normalized = position.trim();
  
  if (normalized === "Sales Manager") return "employee";
  if (normalized === "AGM") return "manager";
  if (normalized === "Assistant General Manager") return "manager";
  if (normalized === "Admin") return "admin";
  if (normalized === "Super Admin") return "owner";
  if (normalized === "Director") return "admin";
  
  const lower = normalized.toLowerCase();
  if (lower === "sales manager") return "employee";
  if (lower === "agm") return "manager";
  if (lower === "assistant general manager") return "manager";
  if (lower === "admin") return "admin";
  if (lower === "super admin") return "owner";
  if (lower === "director") return "admin";
  
  return "employee";
}

function permissionsForRole(role: RoleCode) {
  if (role === "owner") return ["*"];
  if (role === "admin") return ADMIN_SESSION_PERMISSIONS;
  if (role === "manager") return MANAGER_SESSION_PERMISSIONS;
  return EMPLOYEE_SESSION_PERMISSIONS;
}

export class EmployeeService {
  constructor(private readonly employeeRepository = new EmployeeRepository()) {}

  async syncInconsistentEmployees(workspaceId: string): Promise<void> {
    try {
      const { items } = await this.employeeRepository.list(workspaceId, { page: 1, pageSize: 1000 });
      
      const { data: roles, error } = await supabaseAdmin
        .from("employee_workspace_roles")
        .select("employee_id, role_code")
        .eq("workspace_id", workspaceId);
      
      if (error) {
        console.error("Failed to query employee_workspace_roles in sync:", error);
        return;
      }
      
      const roleMap = new Map<string, string>();
      roles?.forEach((r) => roleMap.set(r.employee_id, r.role_code));
      
      for (const emp of items) {
        if (!emp.designation) continue;
        const expectedRole = resolveRoleFromDesignation(emp.designation);
        const currentRole = roleMap.get(emp.id);
        
        if (currentRole !== expectedRole) {
          const permissions = permissionsForRole(expectedRole);
          await this.employeeRepository.ensureInternalRole(
            workspaceId,
            emp.id,
            emp.user_id || emp.id,
            expectedRole,
            permissions
          );
        }
      }
    } catch (err) {
      console.error("Failed to sync inconsistent employees:", err);
    }
  }

  async createEmployee(workspaceId: string, input: EmployeeCreateInput) {
    const employee = await this.employeeRepository.create(workspaceId, input);
    await this.syncInconsistentEmployees(workspaceId);
    return employee;
  }

  listEmployees(workspaceId: string, query: EmployeeListQuery) {
    return this.employeeRepository.list(workspaceId, query);
  }

  updateEmployeeStatus(workspaceId: string, id: string, status: string) {
    return this.employeeRepository.updateStatus(workspaceId, id, status);
  }

  async updateEmployeeProfile(workspaceId: string, id: string, fields: Record<string, any>) {
    const employee = await this.employeeRepository.updateProfile(workspaceId, id, fields);
    if (fields.designation !== undefined) {
      const role = resolveRoleFromDesignation(employee.designation || fields.designation);
      const permissions = permissionsForRole(role);
      await this.employeeRepository.ensureInternalRole(
        workspaceId,
        employee.id,
        employee.user_id || employee.id,
        role,
        permissions
      );
      await this.syncInconsistentEmployees(workspaceId);
    }
    return employee;
  }

  deleteEmployee(workspaceId: string, id: string) {
    return this.employeeRepository.softDeleteEmployee(workspaceId, id);
  }

  async createOrLoadEmployeeSession(input: EmployeeSessionInput) {
    const workspace = await this.employeeRepository.getOrCreateDefaultWorkspace();
    const result = await this.employeeRepository.upsertInternalEmployee(workspace.id, input);

    if (result.status === "multiple") {
      return {
        status: "multiple_matches",
        workspace,
        profiles: result.matches?.map(m => ({
          id: m.id,
          name: m.full_name,
          employee_code: m.employee_code,
          designation: m.designation ?? "Sales Executive",
          department: m.department ?? "Sales",
          branch: m.branch ?? "Head Office",
          created_at: m.created_at,
          last_login: (m as any).last_login,
          status: m.status
        }))
      };
    }

    const employee = result.employee!;
    
    // Check if the employee already has a role mapping in employee_workspace_roles
    const { data: roleRow } = await supabaseAdmin
      .from("employee_workspace_roles")
      .select("role_code, permissions")
      .eq("workspace_id", workspace.id)
      .eq("employee_id", employee.id)
      .maybeSingle();

    let role: RoleCode;
    let permissions: string[];

    if (!roleRow) {
      // New Employee Creation / Initialization flow (first-time login)
      role = resolveRoleFromDesignation(employee.designation || input.position);
      permissions = permissionsForRole(role);
      await this.employeeRepository.ensureInternalRole(
        workspace.id,
        employee.id,
        employee.user_id || employee.id,
        role,
        permissions
      );
      // Run sync during Employee Creation
      await this.syncInconsistentEmployees(workspace.id);
    } else {
      // Existing Employee Login flow - strictly read-only, no database writes!
      role = roleRow.role_code as RoleCode;
      permissions = roleRow.permissions || permissionsForRole(role);
    }

    const sessionPayload: InternalSessionPayload = {
      userId: employee.user_id || employee.id,
      employeeId: employee.id,
      workspaceId: workspace.id,
      name: employee.full_name,
      position: employee.designation || input.position,
      role,
      permissions,
      issuedAt: new Date().toISOString()
    };
    const department = employee.department || input.department;
    const office = employee.branch || input.office;
    if (department) sessionPayload.department = department;
    if (office) sessionPayload.office = office;

    let assignedTeamId: string | null = null;
    let agmTeam: string | null = null;

    if (role === "manager") {
      let { data: team } = await supabaseAdmin
        .from("agm_teams")
        .select("id, team_name, assigned_agm_user_id")
        .eq("workspace_id", workspace.id)
        .eq("assigned_agm_user_id", employee.id)
        .is("deleted_at", null)
        .maybeSingle();

      if (!team) {
        const teamName = `${employee.full_name} Team`;
        const { data: matchedTeam } = await supabaseAdmin
          .from("agm_teams")
          .select("id, team_name, assigned_agm_user_id")
          .eq("workspace_id", workspace.id)
          .ilike("team_name", teamName)
          .is("deleted_at", null)
          .maybeSingle();

        if (matchedTeam) {
          team = matchedTeam;
        }
      }

      if (team) {
        assignedTeamId = team.id;
        agmTeam = team.team_name;
      }
    } else if (role === "employee" && employee.agm_team_id) {
      const { data: team } = await supabaseAdmin
        .from("agm_teams")
        .select("id, team_name")
        .eq("id", employee.agm_team_id)
        .is("deleted_at", null)
        .maybeSingle();

      if (team) {
        assignedTeamId = team.id;
        agmTeam = team.team_name;
      }
    }

    return {
      status: "success",
      accessToken: createInternalSessionToken(sessionPayload),
      workspace,
      employee: {
        id: employee.id,
        name: employee.full_name,
        email: employee.email,
        employee_code: employee.employee_code,
        position: employee.designation || input.position,
        department: employee.department ?? "",
        office: employee.branch ?? "",
        role,
        agmTeam,
        assignedTeamId
      }
    };
  }
}
