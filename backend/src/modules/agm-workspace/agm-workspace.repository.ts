import { SupabaseRepository } from "../../repositories/supabase-repository.js";
import { toRange } from "../../utils/pagination.js";

export class AgmWorkspaceRepository extends SupabaseRepository {
  async getTeamByAgmId(workspaceId: string, agmId: string) {
    const { data, error } = await this.db
      .from("agm_teams")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("assigned_agm_user_id", agmId)
      .is("deleted_at", null)
      .maybeSingle();
      
    this.ensureNoError(error);
    return data;
  }

  async getTeamMemberCount(workspaceId: string, teamId: string, excludeManagerId?: string): Promise<number> {
    let builder = this.db
      .from("employees")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .eq("agm_team_id", teamId)
      .is("deleted_at", null);
      
    if (excludeManagerId) {
      builder = builder.neq("id", excludeManagerId);
    }
      
    const { count, error } = await builder;
    this.ensureNoError(error);
    return count ?? 0;
  }

  async getCompletedProfileCount(workspaceId: string, teamId: string, excludeManagerId?: string): Promise<number> {
    let builder = this.db
      .from("employees")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .eq("agm_team_id", teamId)
      .eq("professional_profile_completed", true)
      .is("deleted_at", null);
      
    if (excludeManagerId) {
      builder = builder.neq("id", excludeManagerId);
    }
      
    const { count, error } = await builder;
    this.ensureNoError(error);
    return count ?? 0;
  }

  async getRecentlyUpdatedProfiles(workspaceId: string, teamId: string, limit = 5, excludeManagerId?: string) {
    let builder = this.db
      .from("employees")
      .select(`
        id,
        full_name,
        employee_code,
        designation,
        professional_profile_completed,
        updated_at,
        professional_profiles (
          updated_at,
          updated_by
        )
      `)
      .eq("workspace_id", workspaceId)
      .eq("agm_team_id", teamId)
      .is("deleted_at", null);
      
    if (excludeManagerId) {
      builder = builder.neq("id", excludeManagerId);
    }
    
    const { data, error } = await builder
      .order("updated_at", { ascending: false })
      .limit(limit);

    this.ensureNoError(error);
    return data || [];
  }

  async listTeamMembers(
    workspaceId: string,
    teamId: string,
    query: {
      page: number;
      limit: number;
      search?: string | undefined;
      profileStatus: "all" | "completed" | "pending";
      sortBy: "full_name" | "employee_code" | "updated_at";
      sortOrder: "asc" | "desc";
    },
    excludeManagerId?: string
  ) {
    const { from, to } = toRange({ page: query.page, pageSize: query.limit });
    
    let dbQuery = this.db
      .from("employees")
      .select(`
        id,
        full_name,
        employee_code,
        designation,
        status,
        professional_profile_completed,
        updated_at,
        agm_team_id
      `, { count: "exact" })
      .eq("workspace_id", workspaceId)
      .eq("agm_team_id", teamId)
      .is("deleted_at", null);

    if (excludeManagerId) {
      dbQuery = dbQuery.neq("id", excludeManagerId);
    }

    if (query.search) {
      const term = query.search.trim();
      dbQuery = dbQuery.or(`full_name.ilike.%${term}%,employee_code.ilike.%${term}%,phone.ilike.%${term}%,email.ilike.%${term}%`);
    }


    if (query.profileStatus === "completed") {
      dbQuery = dbQuery.eq("professional_profile_completed", true);
    } else if (query.profileStatus === "pending") {
      dbQuery = dbQuery.eq("professional_profile_completed", false);
    }

    const sortBy = query.sortBy || "full_name";
    const sortOrder = query.sortOrder || "asc";
    dbQuery = dbQuery.order(sortBy, { ascending: sortOrder === "asc" }).range(from, to);

    const { data, error, count } = await dbQuery;
    this.ensureNoError(error);

    return {
      items: data || [],
      total: count ?? 0
    };
  }

  async getTeamEntriesPaginated(
    workspaceId: string,
    memberIds: string[],
    query: {
      page: number;
      limit: number;
      search?: string;
      memberId?: string;
      dateFrom?: string;
      dateTo?: string;
    }
  ): Promise<{ items: any[]; total: number }> {
    if (memberIds.length === 0) return { items: [], total: 0 };

    const { from, to } = toRange({ page: query.page, pageSize: query.limit });

    // Select only main-table columns — no join.
    // Employee name/code enrichment is handled in the service layer
    // using the pre-fetched teamMembers map, avoiding the
    // { count: "exact" } + embedded-join incompatibility in PostgREST.
    let dbQuery = this.db
      .from("employee_performance")
      .select(
        "id, date, calls, meetings, site_visits, re_visits, walk_ins, drops, rnr, bookings, follow_ups, remarks, created_at, updated_at, employee_id",
        { count: "exact" }
      )
      .eq("workspace_id", workspaceId)
      .in("employee_id", memberIds)
      .is("deleted_at", null);

    if (query.memberId) {
      dbQuery = dbQuery.eq("employee_id", query.memberId);
    }

    if (query.dateFrom) {
      dbQuery = dbQuery.gte("date", query.dateFrom);
    }

    if (query.dateTo) {
      dbQuery = dbQuery.lte("date", query.dateTo);
    }

    // Search on remarks only (main-table text column).
    // Employee name/code matching is pre-filtered in the service layer
    // by narrowing the memberIds array before this call.
    if (query.search) {
      dbQuery = dbQuery.ilike("remarks", `%${query.search.trim()}%`);
    }

    dbQuery = dbQuery.order("date", { ascending: false }).range(from, to);

    const { data, error, count } = await dbQuery;
    this.ensureNoError(error);

    return {
      items: data || [],
      total: count ?? 0
    };
  }
}
