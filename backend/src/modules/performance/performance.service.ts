import { PerformanceRepository, KpiRecord, PerformanceRecord } from "./performance.repository.js";
import { AppError, NotFoundError } from "../../utils/errors.js";
import { evaluateFunnelHealth } from "./funnel-rules.js";
import { calculateEmployeePerformance, PerformanceInput, KpiRecord as CalcKpiRecord } from "./performance-calculator.js";



// Helper to map KPI category to performance entry database column
const KPI_COLUMN_MAP: Record<string, keyof PerformanceRecord> = {
  calls: "calls",
  meetings: "meetings",
  site_visits: "site_visits",
  re_visits: "re_visits",
  walk_ins: "walk_ins",
  drops: "drops",
  rnr: "rnr",
  bookings: "bookings",
  follow_ups: "follow_ups"
};

// Helper to format a Date object as YYYY-MM-DD in local time
function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// Helper to parse a YYYY-MM-DD (or full ISO string) into a local Date object
function parseLocalDate(dateStr: string): Date {
  const dateOnly = dateStr.split("T")[0]!;
  const [year, month, day] = dateOnly.split("-").map(Number);
  return new Date(year!, month! - 1, day!);
}

export class PerformanceService {
  constructor(private readonly repository = new PerformanceRepository()) {}

  // ─── KPI MASTER SERVICES ───────────────────────────────────────────────────

  async createKpi(workspaceId: string, input: any) {
    return this.repository.createKpi(workspaceId, input);
  }

  async updateKpi(workspaceId: string, id: string, input: any) {
    const kpi = await this.repository.getKpiById(workspaceId, id);
    if (!kpi) throw new NotFoundError("KPI");
    return this.repository.updateKpi(workspaceId, id, input);
  }

  async activateKpi(workspaceId: string, id: string) {
    const kpi = await this.repository.getKpiById(workspaceId, id);
    if (!kpi) throw new NotFoundError("KPI");
    return this.repository.updateKpi(workspaceId, id, { status: "active" });
  }

  async deactivateKpi(workspaceId: string, id: string) {
    const kpi = await this.repository.getKpiById(workspaceId, id);
    if (!kpi) throw new NotFoundError("KPI");
    return this.repository.updateKpi(workspaceId, id, { status: "inactive" });
  }

  async getKpis(workspaceId: string) {
    return this.repository.getKpis(workspaceId);
  }

  // ─── DAILY PERFORMANCE SERVICES ───────────────────────────────────────────

  async submitDailyPerformance(workspaceId: string, employeeId: string, input: any) {
    // 1. Prevent duplicate daily entries
    const existing = await this.repository.getPerformanceByDate(workspaceId, employeeId, input.date);
    if (existing) {
      throw new AppError(409, "DUPLICATE_ENTRY", `A performance entry already exists for ${input.date}.`, { id: existing.id, existing });
    }

    // 2. Submit entry
    const entry = await this.repository.submitPerformance(workspaceId, employeeId, input);

    // 3. Automatically calculate scores
    await this.calculateAndUpsertScores(workspaceId, employeeId, input.date);

    return entry;
  }

  async updateDailyPerformance(workspaceId: string, employeeId: string, id: string, input: any, role: string, editorId: string, reason: string = "Correction") {
    const performance = await this.repository.getPerformanceById(workspaceId, id);
    if (!performance) throw new NotFoundError("Performance Entry");

    const isAdmin = role === "admin" || role === "owner";
    if (performance.employee_id !== employeeId && !isAdmin) {
      throw new AppError(403, "UNAUTHORIZED_UPDATE", "You are not authorized to update this performance entry.");
    }

    // Check editing window: 24 hours
    const createdTime = new Date(performance.created_at);
    const diffHours = (Date.now() - createdTime.getTime()) / (1000 * 60 * 60);
    if (!isAdmin && diffHours > 24) {
      throw new AppError(400, "EDIT_WINDOW_EXPIRED", "The 24-hour editing window for this performance entry has expired.");
    }

    // Check approval lock
    if (performance.status === "approved" && !isAdmin) {
      throw new AppError(400, "RECORD_LOCKED", "This performance entry has been approved and cannot be edited.");
    }

    const oldValues = {
      calls: performance.calls,
      meetings: performance.meetings,
      siteVisits: performance.site_visits,
      reVisits: performance.re_visits,
      walkIns: performance.walk_ins,
      drops: performance.drops,
      rnr: performance.rnr,
      bookings: performance.bookings,
      followUps: performance.follow_ups,
      remarks: performance.remarks,
      status: performance.status
    };

    const newValues = {
      calls: input.calls ?? performance.calls,
      meetings: input.meetings ?? performance.meetings,
      siteVisits: input.siteVisits ?? performance.site_visits,
      reVisits: input.reVisits ?? performance.re_visits,
      walkIns: input.walkIns ?? performance.walk_ins,
      drops: input.drops ?? performance.drops,
      rnr: input.rnr ?? performance.rnr,
      bookings: input.bookings ?? performance.bookings,
      followUps: input.followUps ?? performance.follow_ups,
      remarks: input.remarks ?? performance.remarks,
      status: input.status ?? performance.status
    };

    const updated = await this.repository.updatePerformance(workspaceId, performance.employee_id, id, input, editorId);
    
    // Save audit log
    await this.repository.createAuditLog(workspaceId, {
      performanceId: id,
      employeeId: performance.employee_id,
      updatedBy: editorId,
      oldValues,
      newValues,
      reason
    });

    await this.calculateAndUpsertScores(workspaceId, performance.employee_id, performance.date);

    return updated;
  }


  async getEmployeePerformance(workspaceId: string, employeeId: string, limit = 50) {
    return this.repository.getPerformanceHistory(workspaceId, employeeId, limit);
  }

  async getPerformanceHistory(workspaceId: string, employeeId: string) {
    const [scores, entries] = await Promise.all([
      this.repository.getScores(workspaceId, employeeId),
      this.repository.getPerformanceHistory(workspaceId, employeeId, 20)
    ]);
    return { scores, entries };
  }

  // ─── AUTOMATIC PERFORMANCE SCORING ENGINE ─────────────────────────────────

  private async calculateAndUpsertScores(workspaceId: string, employeeId: string, dateStr: string) {
    // 1. Fetch active KPIs
    const kpis = await this.repository.getKpis(workspaceId);
    const activeKpis = kpis.filter(k => k.status === "active" && k.effective_date <= dateStr);
    if (activeKpis.length === 0) return;

    // 2. Update Daily Score
    const dailyEntry = await this.repository.getPerformanceByDate(workspaceId, employeeId, dateStr);
    if (dailyEntry) {
      const dailyScore = this.computeScoreForEntry(dailyEntry, activeKpis);
      await this.repository.upsertScore(workspaceId, employeeId, {
        periodType: "daily",
        periodStart: dateStr,
        periodEnd: dateStr,
        overallScore: dailyScore.overallScore,
        kpiBreakdown: dailyScore.kpiBreakdown
      });

      // Save KPI details in normalized table
      const detailsList = Object.entries(dailyScore.kpiBreakdown).map(([name, item]: any) => {
        const kpi = activeKpis.find(k => k.kpi_name === name);
        return {
          kpiId: kpi?.id,
          actualValue: item.actual,
          targetValue: item.target,
          weight: item.weight,
          score: item.score
        };
      }).filter(d => d.kpiId);

      await this.repository.savePerformanceDetails(workspaceId, dailyEntry.id, detailsList);
    }


    // 3. Update Weekly Score
    const week = this.getWeekStartEnd(dateStr);
    await this.aggregatePeriodScores(workspaceId, employeeId, "weekly", week.start, week.end);

    // 4. Update Monthly Score
    const month = this.getMonthStartEnd(dateStr);
    await this.aggregatePeriodScores(workspaceId, employeeId, "monthly", month.start, month.end);

    // 5. Update Quarterly Score
    const quarter = this.getQuarterStartEnd(dateStr);
    await this.aggregatePeriodScores(workspaceId, employeeId, "quarterly", quarter.start, quarter.end);

    // 6. Update Yearly Score
    const year = this.getYearStartEnd(dateStr);
    await this.aggregatePeriodScores(workspaceId, employeeId, "yearly", year.start, year.end);
  }

  private computeScoreForEntry(entry: PerformanceRecord, kpis: KpiRecord[]) {
    const metrics: PerformanceInput = {
      calls: Number(entry.calls ?? 0),
      meetings: Number(entry.meetings ?? 0),
      site_visits: Number(entry.site_visits ?? 0),
      re_visits: Number(entry.re_visits ?? 0),
      walk_ins: Number(entry.walk_ins ?? 0),
      drops: Number(entry.drops ?? 0),
      rnr: Number(entry.rnr ?? 0),
      bookings: Number(entry.bookings ?? 0),
      follow_ups: Number(entry.follow_ups ?? 0)
    };

    const calcKpis: CalcKpiRecord[] = kpis.map(k => ({
      kpi_name: k.kpi_name,
      category: k.category,
      target_value: Number(k.target_value),
      weight: Number(k.weight),
      status: k.status
    }));

    const result = calculateEmployeePerformance([metrics], calcKpis);

    return {
      overallScore: result.overallScore,
      kpiBreakdown: result.kpiBreakdown
    };
  }

  private async aggregatePeriodScores(workspaceId: string, employeeId: string, periodType: string, start: string, end: string) {
    const entries = await this.repository.getPerformanceForPeriod(workspaceId, employeeId, start, end);
    
    if (entries.length === 0) {
      await this.repository.upsertScore(workspaceId, employeeId, {
        periodType,
        periodStart: start,
        periodEnd: end,
        overallScore: 0,
        kpiBreakdown: {}
      });
      return;
    }

    const kpis = await this.repository.getKpis(workspaceId);
    const activeKpis = kpis.filter(k => k.status === "active" && k.effective_date <= end);

    const calcEntries: PerformanceInput[] = entries.map(e => ({
      calls: Number(e.calls ?? 0),
      meetings: Number(e.meetings ?? 0),
      site_visits: Number(e.site_visits ?? 0),
      re_visits: Number(e.re_visits ?? 0),
      walk_ins: Number(e.walk_ins ?? 0),
      drops: Number(e.drops ?? 0),
      rnr: Number(e.rnr ?? 0),
      bookings: Number(e.bookings ?? 0),
      follow_ups: Number(e.follow_ups ?? 0)
    }));

    const calcKpis: CalcKpiRecord[] = activeKpis.map(k => ({
      kpi_name: k.kpi_name,
      category: k.category,
      target_value: Number(k.target_value),
      weight: Number(k.weight),
      status: k.status
    }));

    const result = calculateEmployeePerformance(calcEntries, calcKpis);

    await this.repository.upsertScore(workspaceId, employeeId, {
      periodType,
      periodStart: start,
      periodEnd: end,
      overallScore: result.overallScore,
      kpiBreakdown: result.kpiBreakdown
    });
  }


  // ─── PERIOD BOUNDARIES HELPERS ─────────────────────────────────────────────

  private getWeekStartEnd(dateStr: string) {
    const d = parseLocalDate(dateStr);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // adjust when day is sunday
    const monday = new Date(d.setDate(diff));
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    return {
      start: formatLocalDate(monday),
      end: formatLocalDate(sunday)
    };
  }

  private getMonthStartEnd(dateStr: string) {
    const d = parseLocalDate(dateStr);
    const start = new Date(d.getFullYear(), d.getMonth(), 1);
    const end = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    return {
      start: formatLocalDate(start),
      end: formatLocalDate(end)
    };
  }

  private getQuarterStartEnd(dateStr: string) {
    const d = parseLocalDate(dateStr);
    const quarter = Math.floor(d.getMonth() / 3);
    const start = new Date(d.getFullYear(), quarter * 3, 1);
    const end = new Date(d.getFullYear(), (quarter + 1) * 3, 0);
    return {
      start: formatLocalDate(start),
      end: formatLocalDate(end)
    };
  }

  private getYearStartEnd(dateStr: string) {
    const d = parseLocalDate(dateStr);
    const start = new Date(d.getFullYear(), 0, 1);
    const end = new Date(d.getFullYear(), 11, 31);
    return {
      start: formatLocalDate(start),
      end: formatLocalDate(end)
    };
  }

  // ─── AGM DASHBOARD METRICS ─────────────────────────────────────────────────

  async getTeamPerformance(workspaceId: string, managerEmployeeId: string) {
    // 1. Fetch the team managed by this AGM using repository helper
    const team = await this.repository.getTeamByAgm(workspaceId, managerEmployeeId);
    if (!team) {
      return { hasTeam: false, teamName: null, members: [] };
    }

    const teamId = team.id;
    const teamName = team.team_name;

    // 2. Fetch all employees in this team (excluding the AGM manager themselves)
    const members = await this.repository.getTeamEmployees(workspaceId, teamId, managerEmployeeId);
    if (members.length === 0) {
      return { hasTeam: true, teamName, members: [], stats: { averageScore: 0, highestPerformer: null, lowestPerformer: null, pendingEntriesCount: 0 } };
    }

    // 3. Fetch current month's start/end dates
    const currentMonth = this.getMonthStartEnd(formatLocalDate(new Date()));

    // 4. Fetch monthly performance scores for these employees
    const memberIds = members.map(m => m.id);
    const scores = await this.repository.getScoresForEmployees(workspaceId, memberIds, "monthly", currentMonth.start);
    
    const scoresMap = new Map<string, number>();
    const breakdownMap = new Map<string, any>();
    scores.forEach(s => {
      scoresMap.set(s.employee_id, Number(s.overall_score));
      breakdownMap.set(s.employee_id, s.kpi_breakdown);
    });

    // 5. Check daily performance entries for today to see who is pending
    const todayStr = formatLocalDate(new Date());
    const entries = await this.repository.getPerformanceSubmissions(workspaceId, memberIds, todayStr);
    
    const submittedIds = new Set(entries.map(e => e.employee_id));
    const pendingMembers = members.filter(m => !submittedIds.has(m.id));

    // 6. Formulate team member list with scores
    let highestScore = -1;
    let lowestScore = 101;
    let highestPerformer: any = null;
    let lowestPerformer: any = null;

    const formattedMembers = members.map(m => {
      const score = scoresMap.get(m.id) ?? 0;

      if (score > highestScore) {
        highestScore = score;
        highestPerformer = { id: m.id, fullName: m.full_name, score };
      }
      if (score < lowestScore && scoresMap.has(m.id)) {
        lowestScore = score;
        lowestPerformer = { id: m.id, fullName: m.full_name, score };
      }

      return {
        id: m.id,
        fullName: m.full_name,
        employeeCode: m.employee_code,
        designation: m.designation,
        score,
        hasSubmittedToday: submittedIds.has(m.id),
        kpiBreakdown: breakdownMap.get(m.id) ?? {}
      };
    });

    // Handle case where lowest performer is not found
    if (!lowestPerformer && formattedMembers.length > 0) {
      const first = formattedMembers[0]!;
      lowestPerformer = { id: first.id, fullName: first.fullName, score: 0 };
    }

    // 7. Calculate aggregate team score from raw underlying data
    const teamEntries = await this.repository.getPerformanceForTeam(workspaceId, teamId, currentMonth.start, currentMonth.end);
    const kpis = await this.repository.getKpis(workspaceId);
    const activeKpis = kpis.filter(k => k.status === "active" && k.effective_date <= currentMonth.end);

    const calcEntries: PerformanceInput[] = teamEntries.map((e: any) => ({
      calls: Number(e.calls ?? 0),
      meetings: Number(e.meetings ?? 0),
      site_visits: Number(e.site_visits ?? 0),
      re_visits: Number(e.re_visits ?? 0),
      walk_ins: Number(e.walk_ins ?? 0),
      drops: Number(e.drops ?? 0),
      rnr: Number(e.rnr ?? 0),
      bookings: Number(e.bookings ?? 0),
      follow_ups: Number(e.follow_ups ?? 0)
    }));

    const calcKpis: CalcKpiRecord[] = activeKpis.map(k => ({
      kpi_name: k.kpi_name,
      category: k.category,
      target_value: Number(k.target_value),
      weight: Number(k.weight),
      status: k.status
    }));

    const teamMonthlyResult = calculateEmployeePerformance(calcEntries, calcKpis);
    const averageScore = teamMonthlyResult.overallScore;

    return {
      hasTeam: true,
      teamName,
      members: formattedMembers,
      stats: {
        averageScore,
        highestPerformer,
        lowestPerformer,
        pendingEntriesCount: pendingMembers.length,
        pendingMembers: pendingMembers.map(m => ({ id: m.id, fullName: m.full_name, code: m.employee_code }))
      }
    };
  }

  // ─── ADMIN DASHBOARD METRICS ───────────────────────────────────────────────

  async getOrganizationPerformance(workspaceId: string) {
    // 1. Fetch all AGM teams
    const teams = await this.repository.getAllTeams(workspaceId);
    const currentMonth = this.getMonthStartEnd(formatLocalDate(new Date()));

    // 2. Fetch raw performance entries for the current month
    const entries = await this.repository.getPerformanceForOrg(workspaceId, currentMonth.start, currentMonth.end);
    const kpis = await this.repository.getKpis(workspaceId);
    const activeKpis = kpis.filter(k => k.status === "active" && k.effective_date <= currentMonth.end);

    const calcKpis: CalcKpiRecord[] = activeKpis.map(k => ({
      kpi_name: k.kpi_name,
      category: k.category,
      target_value: Number(k.target_value),
      weight: Number(k.weight),
      status: k.status
    }));

    const orgEntries: PerformanceInput[] = entries.map((e: any) => ({
      calls: Number(e.calls ?? 0),
      meetings: Number(e.meetings ?? 0),
      site_visits: Number(e.site_visits ?? 0),
      re_visits: Number(e.re_visits ?? 0),
      walk_ins: Number(e.walk_ins ?? 0),
      drops: Number(e.drops ?? 0),
      rnr: Number(e.rnr ?? 0),
      bookings: Number(e.bookings ?? 0),
      follow_ups: Number(e.follow_ups ?? 0)
    }));

    const orgResult = calculateEmployeePerformance(orgEntries, calcKpis);
    const overallScore = orgResult.overallScore;

    const agmComparison = teams.map(t => {
      const teamEntries = entries.filter((e: any) => e.employees?.agm_team_id === t.id);
      const calcTeamEntries: PerformanceInput[] = teamEntries.map((e: any) => ({
        calls: Number(e.calls ?? 0),
        meetings: Number(e.meetings ?? 0),
        site_visits: Number(e.site_visits ?? 0),
        re_visits: Number(e.re_visits ?? 0),
        walk_ins: Number(e.walk_ins ?? 0),
        drops: Number(e.drops ?? 0),
        rnr: Number(e.rnr ?? 0),
        bookings: Number(e.bookings ?? 0),
        follow_ups: Number(e.follow_ups ?? 0)
      }));
      const teamResult = calculateEmployeePerformance(calcTeamEntries, calcKpis);
      const uniqueEmps = new Set(teamEntries.map((e: any) => e.employee_id));

      return {
        teamId: t.id,
        teamName: t.team_name,
        averageScore: teamResult.overallScore,
        memberCount: uniqueEmps.size
      };
    });

    // 3. Count total active employees
    const activeCount = await this.repository.getActiveEmployeesCount(workspaceId);

    return {
      overallScore,
      totalActiveEmployees: activeCount,
      agmComparison,
      periodStart: currentMonth.start,
      periodEnd: currentMonth.end
    };
  }

}
