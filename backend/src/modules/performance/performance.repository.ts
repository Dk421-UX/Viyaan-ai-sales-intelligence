import { SupabaseRepository } from "../../repositories/supabase-repository.js";

export interface KpiRecord {
  id: string;
  workspace_id: string;
  kpi_name: string;
  description: string | null;
  category: string;
  target_value: number;
  weight: number;
  unit: string;
  status: string;
  effective_date: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface PerformanceRecord {
  id: string;
  workspace_id: string;
  employee_id: string;
  date: string;
  calls: number;
  meetings: number;
  site_visits: number;
  re_visits?: number;
  rnr?: number;
  walk_ins?: number;
  drops?: number;
  bookings: number;
  follow_ups: number;
  remarks: string | null;
  status: string;
  approved_by: string | null;
  approved_at: string | null;
  last_edited_by: string | null;
  last_edited_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface PerformanceScoreRecord {
  id: string;
  workspace_id: string;
  employee_id: string;
  period_type: string;
  period_start: string;
  period_end: string;
  overall_score: number;
  kpi_breakdown: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export class PerformanceRepository extends SupabaseRepository {
  // ─── KPI MASTER ─────────────────────────────────────────────────────────────

  async createKpi(workspaceId: string, input: any): Promise<KpiRecord> {
    const { data, error } = await this.db
      .from("kpi_master")
      .insert({
        workspace_id: workspaceId,
        kpi_name: input.kpiName,
        description: input.description ?? null,
        category: input.category,
        target_value: input.targetValue,
        weight: input.weight,
        unit: input.unit,
        status: input.status || "active",
        effective_date: input.effectiveDate || new Date().toISOString().split("T")[0]
      })
      .select("*")
      .single<KpiRecord>();
    this.ensureNoError(error);
    return this.requireData(data);
  }

  async updateKpi(workspaceId: string, id: string, input: any): Promise<KpiRecord> {
    const { data, error } = await this.db
      .from("kpi_master")
      .update({
        kpi_name: input.kpiName,
        description: input.description,
        category: input.category,
        target_value: input.targetValue,
        weight: input.weight,
        unit: input.unit,
        status: input.status,
        effective_date: input.effectiveDate,
        updated_at: new Date().toISOString()
      })
      .eq("workspace_id", workspaceId)
      .eq("id", id)
      .select("*")
      .single<KpiRecord>();
    this.ensureNoError(error);
    return this.requireData(data);
  }

  async getKpis(workspaceId: string): Promise<KpiRecord[]> {
    const { data, error } = await this.db
      .from("kpi_master")
      .select("*")
      .eq("workspace_id", workspaceId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false });
    this.ensureNoError(error);
    // Deduplicate by category: keep only the most recently created record per
    // category. This removes duplicate kpi_master rows that share the same
    // underlying category (e.g. "Re-Visits" / "Re-visits" both map to
    // re_visits, "RNR (Ring No Response)" / "RNR" both map to rnr).
    const seenCategories = new Set<string>();
    const deduplicated: KpiRecord[] = [];
    for (const kpi of (data || [])) {
      if (!seenCategories.has(kpi.category)) {
        seenCategories.add(kpi.category);
        deduplicated.push(kpi);
      }
    }
    // Restore the original kpi_name ascending order for stable display.
    deduplicated.sort((a, b) => a.kpi_name.localeCompare(b.kpi_name));
    return deduplicated;
  }

  async getKpiById(workspaceId: string, id: string): Promise<KpiRecord | null> {
    const { data, error } = await this.db
      .from("kpi_master")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle<KpiRecord>();
    this.ensureNoError(error);
    return data;
  }

  // ─── DAILY PERFORMANCE ENTRY ───────────────────────────────────────────────

  async submitPerformance(workspaceId: string, employeeId: string, input: any): Promise<PerformanceRecord> {
    const { data, error } = await this.db
      .from("employee_performance")
      .insert({
        workspace_id: workspaceId,
        employee_id: employeeId,
        date: input.date,
        calls: input.calls ?? 0,
        meetings: input.meetings ?? 0,
        site_visits: input.siteVisits ?? 0,
        re_visits: input.reVisits ?? 0,
        rnr: input.rnr ?? 0,
        walk_ins: input.walkIns ?? 0,
        drops: input.drops ?? 0,
        bookings: input.bookings ?? 0,
        follow_ups: input.followUps ?? 0,
        remarks: input.remarks ?? null
      })
      .select("*")
      .single<PerformanceRecord>();
    this.ensureNoError(error);
    return this.requireData(data);
  }

  async updatePerformance(workspaceId: string, employeeId: string, id: string, input: any, editorId: string): Promise<PerformanceRecord> {
    const updateObj: Record<string, any> = {
      updated_at: new Date().toISOString(),
      last_edited_by: editorId,
      last_edited_at: new Date().toISOString()
    };
    if (input.calls !== undefined) updateObj.calls = input.calls;
    if (input.meetings !== undefined) updateObj.meetings = input.meetings;
    if (input.siteVisits !== undefined) updateObj.site_visits = input.siteVisits;
    if (input.reVisits !== undefined) updateObj.re_visits = input.reVisits;
    if (input.rnr !== undefined) updateObj.rnr = input.rnr;
    if (input.walkIns !== undefined) updateObj.walk_ins = input.walkIns;
    if (input.drops !== undefined) updateObj.drops = input.drops;
    if (input.bookings !== undefined) updateObj.bookings = input.bookings;
    if (input.followUps !== undefined) updateObj.follow_ups = input.followUps;
    if (input.remarks !== undefined) updateObj.remarks = input.remarks;
    if (input.status !== undefined) updateObj.status = input.status;

    const { data, error } = await this.db
      .from("employee_performance")
      .update(updateObj)
      .eq("workspace_id", workspaceId)
      .eq("employee_id", employeeId)
      .eq("id", id)
      .select("*")
      .single<PerformanceRecord>();
    this.ensureNoError(error);
    return this.requireData(data);
  }


  async getPerformanceByDate(workspaceId: string, employeeId: string, date: string): Promise<PerformanceRecord | null> {
    const { data, error } = await this.db
      .from("employee_performance")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("employee_id", employeeId)
      .eq("date", date)
      .is("deleted_at", null)
      .maybeSingle<PerformanceRecord>();
    this.ensureNoError(error);
    return data;
  }

  async getPerformanceById(workspaceId: string, id: string): Promise<PerformanceRecord | null> {
    const { data, error } = await this.db
      .from("employee_performance")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle<PerformanceRecord>();
    this.ensureNoError(error);
    return data;
  }

  async getPerformanceHistory(workspaceId: string, employeeId: string, limit = 50): Promise<PerformanceRecord[]> {
    const { data, error } = await this.db
      .from("employee_performance")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("employee_id", employeeId)
      .is("deleted_at", null)
      .order("date", { ascending: false })
      .limit(limit);
    this.ensureNoError(error);
    return data || [];
  }

  async getPerformanceForPeriod(workspaceId: string, employeeId: string, startDate: string, endDate: string): Promise<PerformanceRecord[]> {
    const { data, error } = await this.db
      .from("employee_performance")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("employee_id", employeeId)
      .gte("date", startDate)
      .lte("date", endDate)
      .is("deleted_at", null)
      .order("date", { ascending: true });
    this.ensureNoError(error);
    return data || [];
  }

  async getPerformanceForTeam(workspaceId: string, teamId: string, startDate: string, endDate: string) {
    const { data, error } = await this.db
      .from("employee_performance")
      .select(`
        *,
        employees!employee_performance_employee_id_fkey!inner(
          id,
          full_name,
          employee_code,
          agm_team_id
        )
      `)
      .eq("workspace_id", workspaceId)
      .eq("employees.agm_team_id", teamId)
      .eq("employees.status", "active")
      .is("employees.deleted_at", null)
      .gte("date", startDate)
      .lte("date", endDate)
      .is("deleted_at", null)
      .order("date", { ascending: true });
    this.ensureNoError(error);
    return data || [];
  }

  async getPerformanceForOrg(workspaceId: string, startDate: string, endDate: string) {
    const { data, error } = await this.db
      .from("employee_performance")
      .select(`
        *,
        employees!employee_performance_employee_id_fkey!inner(
          id,
          full_name,
          employee_code,
          agm_team_id,
          agm_teams!employees_agm_team_id_fkey!inner(team_name)
        )
      `)
      .eq("workspace_id", workspaceId)
      .eq("employees.status", "active")
      .is("employees.deleted_at", null)
      .is("employees.agm_teams.deleted_at", null)
      .gte("date", startDate)
      .lte("date", endDate)
      .is("deleted_at", null);
    this.ensureNoError(error);
    return data || [];
  }

  // ─── SCORES & HISTORY ───────────────────────────────────────────────────────

  async upsertScore(workspaceId: string, employeeId: string, score: any): Promise<PerformanceScoreRecord> {
    const { data, error } = await this.db
      .from("performance_scores")
      .upsert({
        workspace_id: workspaceId,
        employee_id: employeeId,
        period_type: score.periodType,
        period_start: score.periodStart,
        period_end: score.periodEnd,
        overall_score: score.overallScore,
        kpi_breakdown: score.kpiBreakdown,
        updated_at: new Date().toISOString()
      }, {
        onConflict: "workspace_id,employee_id,period_type,period_start"
      })
      .select("*")
      .single<PerformanceScoreRecord>();
    this.ensureNoError(error);
    return this.requireData(data);
  }

  async getScores(workspaceId: string, employeeId: string, periodType?: string): Promise<PerformanceScoreRecord[]> {
    let builder = this.db
      .from("performance_scores")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("employee_id", employeeId);
    
    if (periodType) {
      builder = builder.eq("period_type", periodType);
    }

    const { data, error } = await builder.order("period_start", { ascending: false });
    this.ensureNoError(error);
    return data || [];
  }

  async getScoresForPeriod(workspaceId: string, employeeId: string, periodType: string, start: string, end: string) {
    const { data, error } = await this.db
      .from("performance_scores")
      .select("overall_score, kpi_breakdown")
      .eq("workspace_id", workspaceId)
      .eq("employee_id", employeeId)
      .eq("period_type", periodType)
      .gte("period_start", start)
      .lte("period_start", end);
    this.ensureNoError(error);
    return data || [];
  }

  async getTeamByAgm(workspaceId: string, agmEmployeeId: string) {
    const { data, error } = await this.db
      .from("agm_teams")
      .select("id, team_name")
      .eq("workspace_id", workspaceId)
      .eq("assigned_agm_user_id", agmEmployeeId)
      .is("deleted_at", null)
      .maybeSingle();
    this.ensureNoError(error);
    return data;
  }

  async getTeamEmployees(workspaceId: string, teamId: string, excludeEmployeeId: string) {
    const { data, error } = await this.db
      .from("employees")
      .select("id, full_name, employee_code, designation")
      .eq("workspace_id", workspaceId)
      .eq("agm_team_id", teamId)
      .neq("id", excludeEmployeeId)
      .is("deleted_at", null);
    this.ensureNoError(error);
    return data || [];
  }

  async getScoresForEmployees(workspaceId: string, employeeIds: string[], periodType: string, periodStart: string) {
    const { data, error } = await this.db
      .from("performance_scores")
      .select("employee_id, overall_score, kpi_breakdown")
      .eq("workspace_id", workspaceId)
      .eq("period_type", periodType)
      .eq("period_start", periodStart)
      .in("employee_id", employeeIds);
    this.ensureNoError(error);
    return data || [];
  }

  async getPerformanceSubmissions(workspaceId: string, employeeIds: string[], date: string) {
    const { data, error } = await this.db
      .from("employee_performance")
      .select("employee_id")
      .eq("workspace_id", workspaceId)
      .eq("date", date)
      .in("employee_id", employeeIds)
      .is("deleted_at", null);
    this.ensureNoError(error);
    return data || [];
  }

  async getAllTeams(workspaceId: string) {
    const { data, error } = await this.db
      .from("agm_teams")
      .select("id, team_name, assigned_agm_user_id")
      .eq("workspace_id", workspaceId)
      .is("deleted_at", null);
    this.ensureNoError(error);
    return data || [];
  }

  async getAllScores(workspaceId: string, periodType: string, periodStart: string) {
    const { data, error } = await this.db
      .from("performance_scores")
      .select(`
        overall_score,
        employee_id,
        employees!inner(
          agm_team_id
        )
      `)
      .eq("workspace_id", workspaceId)
      .eq("period_type", periodType)
      .eq("period_start", periodStart);
    this.ensureNoError(error);
    return data || [];
  }

  async getActiveEmployeesCount(workspaceId: string): Promise<number> {
    const { count, error } = await this.db
      .from("employees")
      .select("id, agm_teams!employees_agm_team_id_fkey!inner(id)", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .eq("status", "active")
      .is("deleted_at", null)
      .is("agm_teams.deleted_at", null);
    this.ensureNoError(error);
    return count ?? 0;
  }

  async savePerformanceDetails(workspaceId: string, performanceId: string, details: any[]): Promise<void> {
    const { error: deleteError } = await this.db
      .from("performance_detail")
      .delete()
      .eq("workspace_id", workspaceId)
      .eq("performance_id", performanceId);
    this.ensureNoError(deleteError);

    if (details.length === 0) return;

    const { error: insertError } = await this.db
      .from("performance_detail")
      .insert(details.map(d => ({
        workspace_id: workspaceId,
        performance_id: performanceId,
        kpi_id: d.kpiId,
        actual_value: d.actualValue,
        target_value: d.targetValue,
        weight: d.weight,
        score: d.score
      })));
    this.ensureNoError(insertError);
  }

  async createAuditLog(workspaceId: string, log: {
    performanceId: string;
    employeeId: string;
    updatedBy: string;
    oldValues: Record<string, any>;
    newValues: Record<string, any>;
    reason: string;
  }): Promise<void> {
    const { error } = await this.db
      .from("performance_audit_log")
      .insert({
        workspace_id: workspaceId,
        performance_id: log.performanceId,
        employee_id: log.employeeId,
        updated_by: log.updatedBy,
        old_values: log.oldValues,
        new_values: log.newValues,
        reason: log.reason
      });
    this.ensureNoError(error);
  }
}

