import { SupabaseRepository } from "../../repositories/supabase-repository.js";
import { AppError } from "../../utils/errors.js";

export interface AgmTeamRecord {
  id: string;
  workspace_id: string;
  team_name: string;
  assigned_agm_user_id: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  updated_by: string | null;
  deleted_at: string | null;
}

export class AgmTeamsRepository extends SupabaseRepository {
  async create(
    workspaceId: string,
    teamName: string,
    assignedAgmUserId: string | null,
    status: string,
    actorEmployeeId: string
  ): Promise<AgmTeamRecord> {
    // Check if the team name already exists
    const existing = await this.findByName(workspaceId, teamName);
    if (existing) {
      throw new AppError(409, "TEAM_ALREADY_EXISTS", `AGM Team with name "${teamName}" already exists.`);
    }

    // Check if AGM is already managing another team
    if (assignedAgmUserId) {
      const managingTeam = await this.getTeamByAgmId(workspaceId, assignedAgmUserId);
      if (managingTeam) {
        throw new AppError(409, "AGM_ALREADY_ASSIGNED", "This AGM is already managing another team.");
      }
    }

    const { data, error } = await this.db
      .from("agm_teams")
      .insert({
        workspace_id: workspaceId,
        team_name: teamName,
        assigned_agm_user_id: assignedAgmUserId || null,
        status,
        created_by: actorEmployeeId,
        updated_by: actorEmployeeId
      })
      .select("*")
      .single<AgmTeamRecord>();

    this.ensureNoError(error, "TEAM_CREATE_FAILED");
    return this.requireData(data);
  }

  async update(
    workspaceId: string,
    teamId: string,
    payload: { teamName?: string | undefined; assignedAgmUserId?: string | null | undefined; status?: string | undefined },
    actorEmployeeId: string
  ): Promise<AgmTeamRecord> {
    // Check name conflict
    if (payload.teamName) {
      const existing = await this.findByName(workspaceId, payload.teamName);
      if (existing && existing.id !== teamId) {
        throw new AppError(409, "TEAM_ALREADY_EXISTS", `AGM Team with name "${payload.teamName}" already exists.`);
      }
    }

    // Check AGM conflict
    if (payload.assignedAgmUserId) {
      const managingTeam = await this.getTeamByAgmId(workspaceId, payload.assignedAgmUserId);
      if (managingTeam && managingTeam.id !== teamId) {
        throw new AppError(409, "AGM_ALREADY_ASSIGNED", "This AGM is already managing another team.");
      }
    }

    const updateData: Record<string, any> = {
      updated_by: actorEmployeeId,
      updated_at: new Date().toISOString()
    };
    if (payload.teamName !== undefined) updateData.team_name = payload.teamName;
    if (payload.assignedAgmUserId !== undefined) updateData.assigned_agm_user_id = payload.assignedAgmUserId;
    if (payload.status !== undefined) updateData.status = payload.status;

    const { data, error } = await this.db
      .from("agm_teams")
      .update(updateData)
      .eq("workspace_id", workspaceId)
      .eq("id", teamId)
      .is("deleted_at", null)
      .select("*")
      .single<AgmTeamRecord>();

    this.ensureNoError(error, "TEAM_UPDATE_FAILED");
    return this.requireData(data);
  }

  async findByName(workspaceId: string, teamName: string): Promise<AgmTeamRecord | null> {
    const { data, error } = await this.db
      .from("agm_teams")
      .select("*")
      .eq("workspace_id", workspaceId)
      .ilike("team_name", teamName)
      .is("deleted_at", null)
      .maybeSingle<AgmTeamRecord>();

    this.ensureNoError(error);
    return data;
  }

  async getTeamByAgmId(workspaceId: string, agmId: string): Promise<AgmTeamRecord | null> {
    const { data, error } = await this.db
      .from("agm_teams")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("assigned_agm_user_id", agmId)
      .is("deleted_at", null)
      .maybeSingle<AgmTeamRecord>();

    this.ensureNoError(error);
    return data;
  }

  async getById(workspaceId: string, id: string): Promise<AgmTeamRecord | null> {
    const { data, error } = await this.db
      .from("agm_teams")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle<AgmTeamRecord>();

    this.ensureNoError(error);
    return data;
  }

  async list(workspaceId: string) {
    const { data: teams, error } = await this.db
      .from("agm_teams")
      .select("*")
      .eq("workspace_id", workspaceId)
      .is("deleted_at", null)
      .order("team_name");

    this.ensureNoError(error, "TEAMS_LIST_FAILED");
    const teamRecords = (teams || []) as AgmTeamRecord[];

    // Fetch managers and active employee counts
    const agmIds = teamRecords.map(t => t.assigned_agm_user_id).filter(Boolean) as string[];
    let agmMap = new Map<string, any>();
    if (agmIds.length > 0) {
      const { data: employees, error: empError } = await this.db
        .from("employees")
        .select("id, full_name, email, employee_code, designation")
        .in("id", agmIds);
      this.ensureNoError(empError);
      agmMap = new Map((employees || []).map(e => [e.id, e]));
    }

    // Count members per team
    const { data: members, error: memError } = await this.db
      .from("employees")
      .select("agm_team_id")
      .eq("workspace_id", workspaceId)
      .is("deleted_at", null)
      .not("agm_team_id", "is", null);
    this.ensureNoError(memError);

    const countsMap = new Map<string, number>();
    for (const m of (members || [])) {
      const teamId = m.agm_team_id;
      countsMap.set(teamId, (countsMap.get(teamId) || 0) + 1);
    }

    return teamRecords.map(team => ({
      id: team.id,
      teamName: team.team_name,
      status: team.status,
      assignedAgmUserId: team.assigned_agm_user_id,
      agm: team.assigned_agm_user_id ? agmMap.get(team.assigned_agm_user_id) || null : null,
      memberCount: countsMap.get(team.id) || 0,
      createdAt: team.created_at,
      updatedAt: team.updated_at
    }));
  }

  async getEmployeeTeamAndAgm(workspaceId: string, employeeId: string) {
    // 1. Get employee
    const { data: emp, error: empError } = await this.db
      .from("employees")
      .select("agm_team_id")
      .eq("workspace_id", workspaceId)
      .eq("id", employeeId)
      .maybeSingle();

    this.ensureNoError(empError);
    if (!emp || !emp.agm_team_id) return null;

    // 2. Get team details
    const team = await this.getById(workspaceId, emp.agm_team_id);
    if (!team) return null;

    // 3. Get AGM details
    let agm = null;
    if (team.assigned_agm_user_id) {
      const { data: manager, error: mgrError } = await this.db
        .from("employees")
        .select("id, full_name, email, employee_code, designation")
        .eq("id", team.assigned_agm_user_id)
        .maybeSingle();
      this.ensureNoError(mgrError);
      agm = manager;
    }

    return {
      id: team.id,
      teamName: team.team_name,
      status: team.status,
      agm
    };
  }

  async assignEmployeeToTeam(workspaceId: string, employeeId: string, teamId: string): Promise<void> {
    const { error } = await this.db
      .from("employees")
      .update({
        agm_team_id: teamId,
        updated_at: new Date().toISOString()
      })
      .eq("workspace_id", workspaceId)
      .eq("id", employeeId);

    this.ensureNoError(error, "EMPLOYEE_TEAM_ASSIGNMENT_FAILED");
  }

  async getMembers(workspaceId: string, teamId: string) {
    const { data, error } = await this.db
      .from("employees")
      .select("id, full_name, email, employee_code, designation, status")
      .eq("workspace_id", workspaceId)
      .eq("agm_team_id", teamId)
      .is("deleted_at", null);

    this.ensureNoError(error, "TEAM_MEMBERS_FAILED");
    return data || [];
  }

  async getAvailableAgms(workspaceId: string, excludeTeamId?: string) {
    // Fetch employee IDs who have the 'manager' role
    const { data: rolesData, error: rolesError } = await this.db
      .from("employee_workspace_roles")
      .select("employee_id")
      .eq("workspace_id", workspaceId)
      .eq("role_code", "manager");

    this.ensureNoError(rolesError);
    const managerIds = (rolesData || []).map(r => r.employee_id);
    if (managerIds.length === 0) return [];

    // Find which managers are currently assigned to teams
    let agmQuery = this.db
      .from("agm_teams")
      .select("assigned_agm_user_id")
      .eq("workspace_id", workspaceId)
      .is("deleted_at", null)
      .not("assigned_agm_user_id", "is", null);

    if (excludeTeamId) {
      agmQuery = agmQuery.neq("id", excludeTeamId);
    }

    const { data: activeAgms, error: agmsError } = await agmQuery;
    this.ensureNoError(agmsError);

    const assignedAgmIds = (activeAgms || []).map(a => a.assigned_agm_user_id);
    const availableManagerIds = managerIds.filter(id => !assignedAgmIds.includes(id));
    if (availableManagerIds.length === 0) return [];

    const { data: employees, error: empError } = await this.db
      .from("employees")
      .select("id, full_name, email, employee_code, designation")
      .eq("workspace_id", workspaceId)
      .in("id", availableManagerIds)
      .is("deleted_at", null);

    this.ensureNoError(empError);
    return employees || [];
  }
}
