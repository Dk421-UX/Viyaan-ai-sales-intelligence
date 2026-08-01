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

function roleForPosition(position: string): RoleCode {
  const normalized = position.toLowerCase();
  if (normalized.includes("super admin")) return "owner";
  if (["admin", "director"].some((keyword) => normalized.includes(keyword))) return "admin";
  if (normalized.includes("manager")) return "manager";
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

  createEmployee(workspaceId: string, input: EmployeeCreateInput) {
    return this.employeeRepository.create(workspaceId, input);
  }

  listEmployees(workspaceId: string, query: EmployeeListQuery) {
    return this.employeeRepository.list(workspaceId, query);
  }

  updateEmployeeStatus(workspaceId: string, id: string, status: string) {
    return this.employeeRepository.updateStatus(workspaceId, id, status);
  }

  updateEmployeeProfile(workspaceId: string, id: string, fields: Record<string, any>) {
    return this.employeeRepository.updateProfile(workspaceId, id, fields);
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
    const role = roleForPosition(employee.designation || input.position);
    const permissions = permissionsForRole(role);
    await this.employeeRepository.ensureInternalRole(
      workspace.id,
      employee.id,
      employee.user_id || employee.id,
      role,
      permissions
    );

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

        if (matchedTeam && !matchedTeam.assigned_agm_user_id) {
          await supabaseAdmin
            .from("agm_teams")
            .update({ assigned_agm_user_id: employee.id })
            .eq("id", matchedTeam.id);
          
          team = { ...matchedTeam, assigned_agm_user_id: employee.id };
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
