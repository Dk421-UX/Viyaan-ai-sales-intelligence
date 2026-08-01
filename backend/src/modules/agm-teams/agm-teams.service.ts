import { AgmTeamsRepository } from "./agm-teams.repository.js";
import { AppError, ForbiddenError, NotFoundError } from "../../utils/errors.js";
import type { CreateTeamInput, UpdateTeamInput } from "./agm-teams.validators.js";
import type { RoleCode } from "../../types/auth.js";

export class AgmTeamService {
  constructor(private readonly repository = new AgmTeamsRepository()) {}

  async createTeam(workspaceId: string, actorEmployeeId: string, input: CreateTeamInput) {
    return this.repository.create(
      workspaceId,
      input.teamName,
      input.assignedAgmUserId ?? null,
      input.status || "active",
      actorEmployeeId
    );
  }

  async updateTeam(workspaceId: string, teamId: string, actorEmployeeId: string, input: UpdateTeamInput) {
    const team = await this.repository.getById(workspaceId, teamId);
    if (!team) throw new NotFoundError("AGM Team");

    return this.repository.update(workspaceId, teamId, input, actorEmployeeId);
  }

  async getTeam(workspaceId: string, teamId: string) {
    const team = await this.repository.getById(workspaceId, teamId);
    if (!team) throw new NotFoundError("AGM Team");
    return team;
  }

  async getTeamIdByManagerId(workspaceId: string, managerId: string): Promise<string | null> {
    const team = await this.repository.getTeamByAgmId(workspaceId, managerId);
    return team ? team.id : null;
  }

  async listTeams(workspaceId: string) {
    return this.repository.list(workspaceId);
  }

  async getEmployeeTeam(workspaceId: string, employeeId: string) {
    return this.repository.getEmployeeTeamAndAgm(workspaceId, employeeId);
  }

  async assignEmployee(
    workspaceId: string,
    actorEmployeeId: string,
    actorRole: RoleCode,
    employeeId: string,
    teamId: string
  ) {
    // 1. Verify team exists and is active
    const team = await this.repository.getById(workspaceId, teamId);
    if (!team) throw new NotFoundError("AGM Team");
    if (team.status !== "active") {
      throw new AppError(400, "INACTIVE_TEAM", "Cannot assign to an inactive team.");
    }

    // 2. Access Control:
    // If the actor is a standard employee, they can only self-assign during onboarding
    if (actorRole === "employee") {
      if (actorEmployeeId !== employeeId) {
        throw new ForbiddenError("You can only assign yourself to a team.");
      }
      // Verify employee doesn't already have a team assigned
      const currentTeam = await this.repository.getEmployeeTeamAndAgm(workspaceId, employeeId);
      if (currentTeam) {
        throw new ForbiddenError("You are already assigned to a team. Contact your Administrator to transfer.");
      }
    } else if (actorRole !== "admin" && actorRole !== "owner") {
      throw new ForbiddenError("Only Administrators can assign employees to a team.");
    }

    await this.repository.assignEmployeeToTeam(workspaceId, employeeId, teamId);
    return { success: true };
  }

  async transferEmployee(
    workspaceId: string,
    actorRole: RoleCode,
    employeeId: string,
    teamId: string
  ) {
    // Transfers are strictly admin-only
    if (actorRole !== "admin" && actorRole !== "owner") {
      throw new ForbiddenError("Only Administrators can transfer employees between teams.");
    }

    const team = await this.repository.getById(workspaceId, teamId);
    if (!team) throw new NotFoundError("AGM Team");
    if (team.status !== "active") {
      throw new AppError(400, "INACTIVE_TEAM", "Cannot transfer to an inactive team.");
    }

    await this.repository.assignEmployeeToTeam(workspaceId, employeeId, teamId);
    return { success: true };
  }

  async getTeamMembers(workspaceId: string, actorEmployeeId: string, actorRole: RoleCode, teamId: string) {
    // 1. Verify team exists
    const team = await this.repository.getById(workspaceId, teamId);
    if (!team) throw new NotFoundError("AGM Team");

    // 2. Verify authorization: Admin/Owner, or the assigned AGM of the team
    const isTeamAgm = team.assigned_agm_user_id === actorEmployeeId;
    const isAdmin = actorRole === "admin" || actorRole === "owner";

    if (!isAdmin && !isTeamAgm) {
      throw new ForbiddenError("Access denied: You are not the manager of this team.");
    }

    return this.repository.getMembers(workspaceId, teamId);
  }

  async getAvailableAgms(workspaceId: string, excludeTeamId?: string) {
    return this.repository.getAvailableAgms(workspaceId, excludeTeamId);
  }
}
