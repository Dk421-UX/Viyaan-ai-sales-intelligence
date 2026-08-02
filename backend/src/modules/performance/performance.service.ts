import { PerformanceRepository, KpiRecord, PerformanceRecord } from "./performance.repository.js";
import { AppError, NotFoundError } from "../../utils/errors.js";
import { evaluateFunnelHealth } from "./funnel-rules.js";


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
    // 1. Extract targets for the funnel stages
    const targets = {
      calls: kpis.find(k => k.category === "calls")?.target_value ?? 30,
      meetings: kpis.find(k => k.category === "meetings")?.target_value ?? 3,
      site_visits: kpis.find(k => k.category === "site_visits")?.target_value ?? 1,
      bookings: kpis.find(k => k.category === "bookings")?.target_value ?? 1,
      follow_ups: kpis.find(k => k.category === "follow_ups")?.target_value ?? 10
    };

    // 2. Extract metrics
    const metrics = {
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

    // 3. Evaluate funnel health
    const evaluation = evaluateFunnelHealth(metrics, targets);

    // 4. Build standard kpiBreakdown to keep data format matching exactly as before
    const kpiBreakdown: Record<string, any> = {};
    for (const kpi of kpis) {
      const col = KPI_COLUMN_MAP[kpi.category];
      if (!col) continue;

      const actual = Number(entry[col] ?? 0);
      const target = Number(kpi.target_value);
      const weight = Number(kpi.weight);

      // Keep original achievement and score format for individual KPI display
      const achievement = target > 0 ? Math.min(1.0, actual / target) : 1.0;
      const weightedScore = achievement * weight;

      kpiBreakdown[kpi.kpi_name] = {
        category: kpi.category,
        actual,
        target,
        weight,
        achievement: Math.round(achievement * 100),
        score: Math.round(weightedScore * 100) / 100
      };
    }

    return {
      overallScore: evaluation.score,
      kpiBreakdown
    };
  }

  private async aggregatePeriodScores(workspaceId: string, employeeId: string, periodType: string, start: string, end: string) {
    // We average the daily scores recorded in that period using repository method
    const items = await this.repository.getScoresForPeriod(workspaceId, employeeId, "daily", start, end);
    
    if (items.length === 0) {
      // Upsert a zero score if all entries were removed
      await this.repository.upsertScore(workspaceId, employeeId, {
        periodType,
        periodStart: start,
        periodEnd: end,
        overallScore: 0,
        kpiBreakdown: {}
      });
      return;
    }

    let totalScoreSum = 0;
    const kpiAgg: Record<string, { actual: number; target: number; weight: number }> = {};

    for (const item of items) {
      totalScoreSum += Number(item.overall_score);
      const breakdown = item.kpi_breakdown as Record<string, any>;
      for (const [name, kpi] of Object.entries(breakdown)) {
        if (!kpiAgg[name]) {
          kpiAgg[name] = { actual: 0, target: 0, weight: kpi.weight };
        }
        kpiAgg[name]!.actual += kpi.actual;
        kpiAgg[name]!.target += kpi.target;
      }
    }

    const overallScore = Math.round((totalScoreSum / items.length) * 100) / 100;
    const kpiBreakdown: Record<string, any> = {};

    for (const [name, data] of Object.entries(kpiAgg)) {
      const achievement = data.target > 0 ? Math.min(1.0, data.actual / data.target) : 1.0;
      kpiBreakdown[name] = {
        actual: data.actual,
        target: data.target,
        weight: data.weight,
        achievement: Math.round(achievement * 100),
        score: Math.round(achievement * data.weight * 100) / 100
      };
    }

    await this.repository.upsertScore(workspaceId, employeeId, {
      periodType,
      periodStart: start,
      periodEnd: end,
      overallScore,
      kpiBreakdown
    });
  }

  // ─── PERIOD BOUNDARIES HELPERS ─────────────────────────────────────────────

  private getWeekStartEnd(dateStr: string) {
    const d = new Date(dateStr);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // adjust when day is sunday
    const monday = new Date(d.setDate(diff));
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    return {
      start: monday.toISOString().split("T")[0]!,
      end: sunday.toISOString().split("T")[0]!
    };
  }

  private getMonthStartEnd(dateStr: string) {
    const d = new Date(dateStr);
    const start = new Date(d.getFullYear(), d.getMonth(), 1);
    const end = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    return {
      start: start.toISOString().split("T")[0]!,
      end: end.toISOString().split("T")[0]!
    };
  }

  private getQuarterStartEnd(dateStr: string) {
    const d = new Date(dateStr);
    const quarter = Math.floor(d.getMonth() / 3);
    const start = new Date(d.getFullYear(), quarter * 3, 1);
    const end = new Date(d.getFullYear(), (quarter + 1) * 3, 0);
    return {
      start: start.toISOString().split("T")[0]!,
      end: end.toISOString().split("T")[0]!
    };
  }

  private getYearStartEnd(dateStr: string) {
    const d = new Date(dateStr);
    const start = new Date(d.getFullYear(), 0, 1);
    const end = new Date(d.getFullYear(), 11, 31);
    return {
      start: start.toISOString().split("T")[0]!,
      end: end.toISOString().split("T")[0]!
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
    const currentMonth = this.getMonthStartEnd(new Date().toISOString().split("T")[0]!);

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
    const todayStr = new Date().toISOString().split("T")[0]!;
    const entries = await this.repository.getPerformanceSubmissions(workspaceId, memberIds, todayStr);
    
    const submittedIds = new Set(entries.map(e => e.employee_id));
    const pendingMembers = members.filter(m => !submittedIds.has(m.id));

    // 6. Formulate team member list with scores
    let scoreSum = 0;
    let highestScore = -1;
    let lowestScore = 101;
    let highestPerformer: any = null;
    let lowestPerformer: any = null;

    const formattedMembers = members.map(m => {
      const score = scoresMap.get(m.id) ?? 0;
      scoreSum += score;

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

    const averageScore = Math.round((scoreSum / formattedMembers.length) * 100) / 100;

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
    const currentMonth = this.getMonthStartEnd(new Date().toISOString().split("T")[0]!);

    // 2. Fetch all scores for the current month
    const scores = await this.repository.getAllScores(workspaceId, "monthly", currentMonth.start);

    const teamScoresMap: Record<string, { sum: number; count: number }> = {};
    let totalScoreSum = 0;
    let totalScoreCount = 0;

    scores.forEach((s: any) => {
      const teamId = s.employees?.agm_team_id;
      const score = Number(s.overall_score);

      totalScoreSum += score;
      totalScoreCount++;

      if (teamId) {
        if (!teamScoresMap[teamId]) {
          teamScoresMap[teamId] = { sum: 0, count: 0 };
        }
        teamScoresMap[teamId]!.sum += score;
        teamScoresMap[teamId]!.count++;
      }
    });

    const agmComparison = teams.map(t => {
      const data = teamScoresMap[t.id];
      const avg = data && data.count > 0 ? Math.round((data.sum / data.count) * 100) / 100 : 0;
      return {
        teamId: t.id,
        teamName: t.team_name,
        averageScore: avg,
        memberCount: data?.count ?? 0
      };
    });

    // 3. Count total active employees
    const activeCount = await this.repository.getActiveEmployeesCount(workspaceId);

    const overallScore = totalScoreCount > 0 ? Math.round((totalScoreSum / totalScoreCount) * 100) / 100 : 0;

    return {
      overallScore,
      totalActiveEmployees: activeCount,
      agmComparison,
      periodStart: currentMonth.start,
      periodEnd: currentMonth.end
    };
  }
}
