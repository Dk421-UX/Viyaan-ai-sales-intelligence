import { AgmWorkspaceRepository } from "./agm-workspace.repository.js";
import { ForbiddenError, NotFoundError } from "../../utils/errors.js";
import { supabaseAdmin } from "../../config/supabase.js";
import { AiService } from "../ai/ai.service.js";
import { evaluateFunnelHealth } from "../performance/funnel-rules.js";
import { calculateEmployeePerformance, KpiRecord as CalcKpiRecord, PerformanceInput } from "../performance/performance-calculator.js";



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

function getWeekStartEnd(dateStr: string) {
  const d = parseLocalDate(dateStr);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(d.setDate(diff));
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  return {
    start: formatLocalDate(monday),
    end: formatLocalDate(sunday)
  };
}

function getMonthStartEnd(dateStr: string) {
  const d = parseLocalDate(dateStr);
  const start = new Date(d.getFullYear(), d.getMonth(), 1);
  const end = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return {
    start: formatLocalDate(start),
    end: formatLocalDate(end)
  };
}

function fallbackDashboardInsights(stats: {
  totalCalls: number;
  totalMeetings: number;
  totalSiteVisits: number;
  totalBookings: number;
  totalFollowUps: number;
  targetAchievement: number;
  pendingEntriesCount: number;
  weeklyAverageScore: number;
  topPerformer: string;
}) {
  const targets = {
    calls: 30,
    meetings: 3,
    site_visits: 1,
    bookings: 1,
    follow_ups: 10
  };

  const metrics = {
    calls: stats.totalCalls,
    meetings: stats.totalMeetings,
    site_visits: stats.totalSiteVisits,
    bookings: stats.totalBookings,
    follow_ups: stats.totalFollowUps
  };

  const evaluation = evaluateFunnelHealth(metrics, targets);

  const insights = [
    `Team Funnel Status: ${evaluation.level}.`,
    `Funnel Health Score is at ${evaluation.score}%.`
  ];

  if (evaluation.warnings.includes("Unusual progression")) {
    insights.push("Unusual team progression observed. Recommend AGM review.");
  } else if (evaluation.warnings.includes("Weak closing")) {
    insights.push("Site visit engagement exists but booking closing performance is weak. Follow-up improvement required.");
  } else if (evaluation.warnings.includes("Inconsistent progression")) {
    insights.push("Team business progression is inconsistent. Monitor activity relationship.");
  } else if (evaluation.warnings.includes("Progression stopped")) {
    insights.push("Customer progression has stopped at the top funnel. Closing support required.");
  } else {
    insights.push("Team customer progression remains healthy across all stages.");
  }

  if (stats.pendingEntriesCount > 0) {
    insights.push(`${stats.pendingEntriesCount} team members have pending daily submissions today.`);
  }

  return insights;
}

export class AgmWorkspaceService {
  constructor(
    private readonly repository = new AgmWorkspaceRepository(),
    private readonly aiService = new AiService()
  ) {}

  async getDashboardSummary(workspaceId: string, agmEmployeeId: string) {
    const team = await this.repository.getTeamByAgmId(workspaceId, agmEmployeeId);
    if (!team) {
      return {
        hasTeam: false,
        teamName: null,
        totalTeamMembers: 0,
        totalSalesManagers: 0,
        completedProfiles: 0,
        pendingProfiles: 0,
        todayPerformance: 0,
        weeklyPerformance: 0,
        totalCalls: 0,
        totalMeetings: 0,
        totalSiteVisits: 0,
        totalReVisits: 0,
        totalWalkIns: 0,
        totalDrops: 0,
        totalRnr: 0,
        totalBookings: 0,
        totalFollowUps: 0,
        targetAchievement: 0,
        averageTeamScore: 0,
        topPerformer: null,
        pendingEntriesCount: 0,
        pendingMembers: [],
        performanceTrend: [],
        recentActivities: [],
        aiInsights: [],
        recentlyUpdatedProfiles: [],
        recentSiteVisits: []
      };
    }

    const teamId = team.id;
    const teamName = team.team_name;

    // 1. Fetch team members (excluding AGM manager)
    const { data: members, error: memErr } = await supabaseAdmin
      .from("employees")
      .select("id, full_name, employee_code, designation, professional_profile_completed, updated_at")
      .eq("workspace_id", workspaceId)
      .eq("agm_team_id", teamId)
      .neq("id", agmEmployeeId)
      .is("deleted_at", null);
    
    if (memErr) throw memErr;
    const memberIds = (members || []).map(m => m.id);

    if (memberIds.length === 0) {
      return {
        hasTeam: true,
        teamId,
        teamName,
        totalTeamMembers: 0,
        totalSalesManagers: 0,
        completedProfiles: 0,
        pendingProfiles: 0,
        todayPerformance: 0,
        weeklyPerformance: 0,
        totalCalls: 0,
        totalMeetings: 0,
        totalSiteVisits: 0,
        totalReVisits: 0,
        totalWalkIns: 0,
        totalDrops: 0,
        totalRnr: 0,
        totalBookings: 0,
        totalFollowUps: 0,
        targetAchievement: 0,
        averageTeamScore: 0,
        topPerformer: null,
        pendingEntriesCount: 0,
        pendingMembers: [],
        performanceTrend: [],
        recentActivities: [],
        aiInsights: [],
        recentlyUpdatedProfiles: [],
        recentSiteVisits: []
      };
    }

    const totalTeamMembers = memberIds.length;
    const completedProfiles = (members || []).filter(m => m.professional_profile_completed).length;
    const pendingProfiles = totalTeamMembers - completedProfiles;

    const todayStr = formatLocalDate(new Date());
    const week = getWeekStartEnd(todayStr);
    const month = getMonthStartEnd(todayStr);

    // 2. Fetch stats from database
    // Load active KPIs
    const { data: kpiList } = await supabaseAdmin
      .from("kpi_master")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("status", "active")
      .lte("effective_date", todayStr)
      .is("deleted_at", null);

    const activeKpis = kpiList || [];
    const calcKpis = activeKpis.map(k => ({
      kpi_name: k.kpi_name,
      category: k.category,
      target_value: Number(k.target_value),
      weight: Number(k.weight),
      status: k.status
    }));

    // - Today's Performance (aggregate raw today entries)
    const { data: todayEntries } = await supabaseAdmin
      .from("employee_performance")
      .select("calls, meetings, site_visits, re_visits, walk_ins, drops, rnr, bookings, follow_ups")
      .eq("workspace_id", workspaceId)
      .eq("date", todayStr)
      .in("employee_id", memberIds)
      .is("deleted_at", null);

    const todayCalcEntries = (todayEntries || []).map(e => ({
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

    const todayResult = calculateEmployeePerformance(todayCalcEntries, calcKpis);
    const todayPerformance = todayResult.overallScore;

    // - Weekly Performance (aggregate raw week entries)
    const { data: weeklyEntries } = await supabaseAdmin
      .from("employee_performance")
      .select("calls, meetings, site_visits, re_visits, walk_ins, drops, rnr, bookings, follow_ups")
      .eq("workspace_id", workspaceId)
      .gte("date", week.start)
      .lte("date", week.end)
      .in("employee_id", memberIds)
      .is("deleted_at", null);

    const weeklyCalcEntries = (weeklyEntries || []).map(e => ({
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

    const weeklyResult = calculateEmployeePerformance(weeklyCalcEntries, calcKpis);
    const weeklyPerformance = weeklyResult.overallScore;

    // - Monthly Team Metrics Aggregation (for all standard metrics)
    const { data: monthlyEntries } = await supabaseAdmin
      .from("employee_performance")
      .select("calls, meetings, site_visits, re_visits, walk_ins, drops, rnr, bookings, follow_ups")
      .eq("workspace_id", workspaceId)
      .gte("date", month.start)
      .lte("date", month.end)
      .in("employee_id", memberIds)
      .is("deleted_at", null);

    let totalCalls = 0;
    let totalMeetings = 0;
    let totalSiteVisits = 0;
    let totalReVisits = 0;
    let totalWalkIns = 0;
    let totalDrops = 0;
    let totalRnr = 0;
    let totalBookings = 0;
    let totalFollowUps = 0;

    if (monthlyEntries) {
      monthlyEntries.forEach(e => {
        totalCalls += Number(e.calls || 0);
        totalMeetings += Number(e.meetings || 0);
        totalSiteVisits += Number(e.site_visits || 0);
        totalReVisits += Number(e.re_visits || 0);
        totalWalkIns += Number(e.walk_ins || 0);
        totalDrops += Number(e.drops || 0);
        totalRnr += Number(e.rnr || 0);
        totalBookings += Number(e.bookings || 0);
        totalFollowUps += Number(e.follow_ups || 0);
      });
    }

    const monthlyCalcEntries = (monthlyEntries || []).map(e => ({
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

    // - Average Team Score (average monthly score using raw team monthly entries)
    const monthlyResult = calculateEmployeePerformance(monthlyCalcEntries, calcKpis);
    const averageTeamScore = monthlyResult.overallScore;

    // - Top Performer (still fetched using individual monthly scores for leaderboard)
    const { data: monthlyScores } = await supabaseAdmin
      .from("performance_scores")
      .select("employee_id, overall_score")
      .eq("workspace_id", workspaceId)
      .eq("period_type", "monthly")
      .eq("period_start", month.start)
      .in("employee_id", memberIds);

    let topPerformer = null;
    if (monthlyScores && monthlyScores.length > 0) {
      const top = monthlyScores.reduce((prev, curr) => (Number(prev.overall_score) > Number(curr.overall_score)) ? prev : curr);
      const topEmp = members.find(m => m.id === top.employee_id);
      if (topEmp) {
        topPerformer = {
          id: topEmp.id,
          fullName: topEmp.full_name,
          score: Number(top.overall_score)
        };
      }
    }

    // - Target Achievement % (aggregate team performance against active calendar targets for the elapsed month days)
    // Elapsed working days in the month
    const elapsedDays = Math.max(1, new Date().getDate());

    const calendarCalcKpis = activeKpis.map(k => ({
      kpi_name: k.kpi_name,
      category: k.category,
      target_value: Number(k.target_value ?? 0) * elapsedDays * totalTeamMembers,
      weight: Number(k.weight),
      status: k.status
    }));

    const aggregatedTotals: PerformanceInput = {
      calls: totalCalls,
      meetings: totalMeetings,
      site_visits: totalSiteVisits,
      re_visits: totalReVisits,
      walk_ins: totalWalkIns,
      drops: totalDrops,
      rnr: totalRnr,
      bookings: totalBookings,
      follow_ups: totalFollowUps
    };

    const targetAchievementResult = calculateEmployeePerformance([aggregatedTotals], calendarCalcKpis);
    const targetAchievement = targetAchievementResult.overallScore;


    // - Pending daily entries for today
    const { data: todaySubmissions } = await supabaseAdmin
      .from("employee_performance")
      .select("employee_id")
      .eq("workspace_id", workspaceId)
      .eq("date", todayStr)
      .in("employee_id", memberIds)
      .is("deleted_at", null);

    const submittedIds = new Set((todaySubmissions || []).map(s => s.employee_id));
    const pendingMembers = (members || [])
      .filter(m => !submittedIds.has(m.id))
      .map(m => ({ id: m.id, fullName: m.full_name, code: m.employee_code }));
    const pendingEntriesCount = pendingMembers.length;

    // - Performance Trend (average daily scores for last 7 days)
    const trendDays = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      trendDays.push(formatLocalDate(d));
    }

    const { data: dailyScoresRange } = await supabaseAdmin
      .from("performance_scores")
      .select("period_start, overall_score")
      .eq("workspace_id", workspaceId)
      .eq("period_type", "daily")
      .in("period_start", trendDays)
      .in("employee_id", memberIds);

    const performanceTrend = trendDays.map(date => {
      const dayScores = (dailyScoresRange || []).filter(s => s.period_start === date);
      const avg = dayScores.length > 0
        ? Math.round(dayScores.reduce((sum, s) => sum + Number(s.overall_score), 0) / dayScores.length * 100) / 100
        : 0;
      return { date, score: avg };
    });

    // - Recent Activities
    const { data: audits } = await supabaseAdmin
      .from("performance_audit_log")
      .select("updated_at, employee_id, reason")
      .eq("workspace_id", workspaceId)
      .in("employee_id", memberIds)
      .order("updated_at", { ascending: false })
      .limit(5);

    const recentActivities = [];
    if (audits) {
      for (const a of audits) {
        const emp = (members || []).find(m => m.id === a.employee_id);
        const dateStr = new Date(a.updated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + " " + new Date(a.updated_at).toLocaleDateString();
        recentActivities.push({
          message: `${emp?.full_name || "Manager"}'s performance entry was edited (Reason: ${a.reason})`,
          timestamp: a.updated_at,
          timeStr: dateStr
        });
      }
    }

    if (recentActivities.length === 0) {
      const { data: recentSubmissions } = await supabaseAdmin
        .from("employee_performance")
        .select("created_at, employee_id, date")
        .eq("workspace_id", workspaceId)
        .in("employee_id", memberIds)
        .order("created_at", { ascending: false })
        .limit(5);

      if (recentSubmissions) {
        recentSubmissions.forEach(sub => {
          const emp = (members || []).find(m => m.id === sub.employee_id);
          const dateStr = new Date(sub.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + " " + new Date(sub.created_at).toLocaleDateString();
          recentActivities.push({
            message: `${emp?.full_name || "Manager"} submitted daily performance for ${sub.date}`,
            timestamp: sub.created_at,
            timeStr: dateStr
          });
        });
      }
    }

    // - Recently Updated Profiles
    const recentlyUpdatedRaw = await this.repository.getRecentlyUpdatedProfiles(workspaceId, teamId, 5, agmEmployeeId);
    
    const recentlyUpdated = await Promise.all(
      recentlyUpdatedRaw.map(async (emp: any) => {
        const profile = emp.professional_profiles?.[0] || null;
        let lastUpdatedBy = "N/A";
        let lastUpdatedAt = emp.updated_at;

        if (profile) {
          lastUpdatedAt = profile.updated_at || emp.updated_at;
          const updaterUuid = profile.updated_by;
          if (updaterUuid) {
            const { data: updaterEmp } = await supabaseAdmin
              .from("employees")
              .select("full_name")
              .eq("workspace_id", workspaceId)
              .eq("id", updaterUuid)
              .maybeSingle();
            
            if (updaterEmp?.full_name) {
              lastUpdatedBy = updaterEmp.full_name;
            } else {
              const { data: updaterAdmin } = await supabaseAdmin
                .from("administrators")
                .select("username")
                .eq("id", updaterUuid)
                .maybeSingle();
              if (updaterAdmin?.username) {
                lastUpdatedBy = `Admin (${updaterAdmin.username})`;
              }
            }
          }
        }

        return {
          id: emp.id,
          fullName: emp.full_name,
          employeeCode: emp.employee_code,
          designation: emp.designation,
          professionalProfileCompleted: emp.professional_profile_completed,
          lastUpdatedAt,
          lastUpdatedBy
        };
      })
    );

    // --- Aggregated Customer Feedback Intelligence segment ---
    // Guard: only include sessions whose customer still exists (not soft-deleted).
    // This is a defence-in-depth filter; deleteCustomer() already hard-deletes pulse
    // sessions, but this ensures stale orphan records are never counted regardless.
    const { data: pulseSessions, error: pulseErr } = await supabaseAdmin
      .from("customer_pulse_sessions")
      .select(`
        id,
        status,
        submitted_at,
        customers!inner(id, display_name, deleted_at),
        customer_pulse_summary(summary_data)
      `)
      .in("employee_id", memberIds)
      .eq("status", "submitted")
      .is("customers.deleted_at", null);

    let totalPulseSubmissions = 0;
    let averageExperienceRating = 0;
    let highPriorityCount = 0;
    let mediumPriorityCount = 0;
    let lowPriorityCount = 0;
    let followUpRequestsCount = 0;
    const concernCounts: Record<string, number> = {};
    const timelineCounts: Record<string, number> = {};
    const recentCustomerIntelligence: any[] = [];

    if (!pulseErr && pulseSessions && pulseSessions.length > 0) {
      totalPulseSubmissions = pulseSessions.length;
      let totalRating = 0;
      let ratingCount = 0;

      const sortedSessions = [...pulseSessions].sort((a, b) => {
        return new Date(b.submitted_at ?? 0).getTime() - new Date(a.submitted_at ?? 0).getTime();
      });

      sortedSessions.forEach((session: any) => {
        const summaryArr = session.customer_pulse_summary;
        const summary = Array.isArray(summaryArr) ? summaryArr[0] : summaryArr;
        const data = summary?.summary_data;

        if (data) {
          const rating = Number(data.overall_satisfaction);
          if (!isNaN(rating)) {
            totalRating += rating;
            ratingCount++;
          }

          const p = data.follow_up_priority;
          if (p === "High") highPriorityCount++;
          else if (p === "Medium") mediumPriorityCount++;
          else if (p === "Low") lowPriorityCount++;

          if (data.contact_preference === true) {
            followUpRequestsCount++;
          }

          const concern = data.primary_concern;
          if (concern && concern !== "None") {
            concernCounts[concern] = (concernCounts[concern] || 0) + 1;
          }

          const timeline = data.purchase_timeline;
          if (timeline) {
            timelineCounts[timeline] = (timelineCounts[timeline] || 0) + 1;
          }

          if (recentCustomerIntelligence.length < 5) {
            recentCustomerIntelligence.push({
              id: session.id,
              customerName: session.customers?.display_name ?? "Customer",
              submittedAt: session.submitted_at,
              rating: rating || 5,
              interest: data.interest_level || "Interested",
              timeline: timeline || "Later",
              concern: concern || "None",
              priority: p || "Medium",
              recommendedAction: data.recommended_action || ""
            });
          }
        }
      });

      if (ratingCount > 0) {
        averageExperienceRating = Math.round((totalRating / ratingCount) * 10) / 10;
      }
    }

    // 3. Generate AI insights from dashboard summary stats.
    // Dashboard metrics are business-critical; AI insights are helpful but non-blocking.
    const insightStats = {
      teamName,
      totalTeamMembers,
      completedProfiles,
      pendingProfiles,
      todayAverageScore: todayPerformance,
      weeklyAverageScore: weeklyPerformance,
      totalCalls,
      totalMeetings,
      totalSiteVisits,
      totalReVisits,
      totalWalkIns,
      totalDrops,
      totalRnr,
      totalBookings,
      totalFollowUps,
      targetAchievement,
      topPerformer: topPerformer ? topPerformer.fullName : "",
      pendingEntriesCount,
      pendingMembersList: pendingMembers.map(pm => pm.fullName)
    };
    const aiInsights = await this.aiService
      .generateDashboardInsights(workspaceId, insightStats)
      .catch(() => fallbackDashboardInsights(insightStats));

    // - Recent Site Visits with GPS info
    let recentSiteVisits: any[] = [];
    try {
      const { data: recentSiteVisitsRaw, error: svErr } = await supabaseAdmin
        .from("customer_site_visits")
        .select("id, property_project_name, visit_time, gps_latitude, gps_longitude, employee_id")
        .in("employee_id", memberIds)
        .order("visit_time", { ascending: false })
        .limit(20);

      if (svErr) {
        console.error("Failed to fetch recent site visits for AGM dashboard:", svErr);
      } else if (recentSiteVisitsRaw) {
        recentSiteVisits = recentSiteVisitsRaw.map((sv: any) => {
          const emp = (members || []).find(m => m.id === sv.employee_id);
          return {
            id: sv.id,
            employeeName: emp?.full_name || "Unknown",
            propertyProjectName: sv.property_project_name || "Unnamed Project",
            visitTime: sv.visit_time,
            gpsLatitude: sv.gps_latitude !== null && sv.gps_latitude !== undefined ? Number(sv.gps_latitude) : null,
            gpsLongitude: sv.gps_longitude !== null && sv.gps_longitude !== undefined ? Number(sv.gps_longitude) : null,
          };
        });
      }
    } catch (err) {
      console.error("Error in getDashboardSummary fetching site visits:", err);
    }

    return {
      hasTeam: true,
      teamId,
      teamName,
      totalTeamMembers,
      totalSalesManagers: totalTeamMembers,
      completedProfiles,
      pendingProfiles,
      todayPerformance,
      weeklyPerformance,
      totalCalls,
      totalMeetings,
      totalSiteVisits,
      totalReVisits,
      totalWalkIns,
      totalDrops,
      totalRnr,
      totalBookings,
      totalFollowUps,
      targetAchievement,
      averageTeamScore,
      topPerformer,
      pendingEntriesCount,
      pendingMembers,
      performanceTrend,
      recentActivities,
      aiInsights,
      recentlyUpdatedProfiles: recentlyUpdated,
      recentSiteVisits,
      customerIntelligence: {
        totalPulseSubmissions,
        averageExperienceRating,
        highPriorityCount,
        mediumPriorityCount,
        lowPriorityCount,
        followUpRequestsCount,
        concernCounts,
        timelineCounts,
        recentCustomerIntelligence
      }
    };
  }


  async getTeamMembers(
    workspaceId: string,
    agmEmployeeId: string,
    query: {
      page: number;
      limit: number;
      search?: string | undefined;
      profileStatus: "all" | "completed" | "pending";
      sortBy: "full_name" | "employee_code" | "updated_at";
      sortOrder: "asc" | "desc";
    }
  ) {
    const team = await this.repository.getTeamByAgmId(workspaceId, agmEmployeeId);
    if (!team) {
      return { items: [], total: 0 };
    }

    const { items, total } = await this.repository.listTeamMembers(workspaceId, team.id, query, agmEmployeeId);
    
    const formattedItems = items.map((emp: any) => ({
      id: emp.id,
      fullName: emp.full_name,
      employeeCode: emp.employee_code,
      designation: emp.designation,
      status: emp.status,
      professionalProfileCompleted: emp.professional_profile_completed,
      lastUpdatedAt: emp.updated_at,
      assignedTeam: team.team_name
    }));

    return {
      items: formattedItems,
      total
    };
  }

  async getEmployeeProfile(workspaceId: string, agmEmployeeId: string, requestedEmployeeId: string) {
    const team = await this.repository.getTeamByAgmId(workspaceId, agmEmployeeId);
    if (!team) {
      throw new ForbiddenError("Access denied: You do not manage any team.");
    }

    const { data: employee, error: empErr } = await supabaseAdmin
      .from("employees")
      .select("id, agm_team_id, full_name, employee_code, designation, department, branch")
      .eq("workspace_id", workspaceId)
      .eq("id", requestedEmployeeId)
      .is("deleted_at", null)
      .maybeSingle();

    if (empErr || !employee) {
      throw new NotFoundError("Employee");
    }

    if (employee.agm_team_id !== team.id) {
      throw new ForbiddenError("Access denied: This employee is not in your team.");
    }

    const { data: profileRecord, error: profileErr } = await supabaseAdmin
      .from("professional_profiles")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("employee_id", requestedEmployeeId)
      .is("deleted_at", null)
      .maybeSingle();

    if (profileErr) {
      throw profileErr;
    }

    if (!profileRecord) {
      return {
        employee: {
          id: employee.id,
          fullName: employee.full_name,
          employeeCode: employee.employee_code,
          designation: employee.designation,
          department: employee.department,
          branch: employee.branch
        },
        profile: null
      };
    }

    let updatedByName = "N/A";
    if (profileRecord.updated_by) {
      const { data: updaterEmp } = await supabaseAdmin
        .from("employees")
        .select("full_name")
        .eq("workspace_id", workspaceId)
        .eq("id", profileRecord.updated_by)
        .maybeSingle();
      if (updaterEmp?.full_name) {
        updatedByName = updaterEmp.full_name;
      } else {
        const { data: updaterAdmin } = await supabaseAdmin
          .from("administrators")
          .select("username")
          .eq("id", profileRecord.updated_by)
          .maybeSingle();
        if (updaterAdmin?.username) {
          updatedByName = `Admin (${updaterAdmin.username})`;
        }
      }
    }

    return {
      employee: {
        id: employee.id,
        fullName: employee.full_name,
        employeeCode: employee.employee_code,
        designation: employee.designation,
        department: employee.department,
        branch: employee.branch
      },
      profile: {
        id: profileRecord.id,
        totalSalesExperienceYears: profileRecord.total_sales_experience_years,
        lifetimeBookings: profileRecord.lifetime_bookings,
        lifetimeSqFtSold: profileRecord.lifetime_sq_ft_sold,
        lifetimeRevenue: profileRecord.lifetime_revenue,
        highestValueDealClosed: profileRecord.highest_value_deal_closed,
        propertyExpertise: profileRecord.property_expertise,
        skillRatings: profileRecord.skill_ratings,
        languagesSpoken: profileRecord.languages_spoken,
        preferredPropertyType: profileRecord.preferred_property_type,
        preferredSalesRegion: profileRecord.preferred_sales_region,
        preferredCustomerSegment: profileRecord.preferred_customer_segment,
        createdAt: profileRecord.created_at,
        updatedAt: profileRecord.updated_at,
        updatedBy: profileRecord.updated_by,
        updatedByName
      }
    };
  }

  async getTeamEntries(
    workspaceId: string,
    agmEmployeeId: string,
    query: {
      page: number;
      limit: number;
      search?: string;
      memberId?: string;
      dateFrom?: string;
      dateTo?: string;
    }
  ) {
    // 1. Resolve AGM's team
    const team = await this.repository.getTeamByAgmId(workspaceId, agmEmployeeId);
    if (!team) {
      return { items: [], total: 0, teamName: null, members: [] };
    }

    // 2. Fetch all member IDs in this team (excluding the AGM themselves)
    const { data: memberRows } = await supabaseAdmin
      .from("employees")
      .select("id, full_name, employee_code")
      .eq("workspace_id", workspaceId)
      .eq("agm_team_id", team.id)
      .neq("id", agmEmployeeId)
      .is("deleted_at", null);

    const teamMembers = memberRows || [];
    const memberIds = teamMembers.map((m: any) => m.id);

    // Build a quick lookup map for enrichment later (avoids a join in the DB query)
    const memberMap = new Map<string, { fullName: string; employeeCode: string }>();
    teamMembers.forEach((m: any) => {
      memberMap.set(m.id, { fullName: m.full_name, employeeCode: m.employee_code });
    });

    if (memberIds.length === 0) {
      return { items: [], total: 0, teamName: team.team_name, members: [] };
    }

    // If a search term is provided, split the work:
    // • Name/code match → narrow memberIds to matching employees (handled here in service)
    // • Remarks match   → forwarded to the repository (.ilike on the main table)
    // This avoids any cross-table .or() which is invalid in PostgREST.
    let repoMemberIds = memberIds;
    let passSearchToRepo = false;

    if (query.search) {
      const term = query.search.toLowerCase().trim();
      const nameCodeMatches = teamMembers
        .filter((m: any) =>
          (m.full_name as string).toLowerCase().includes(term) ||
          (m.employee_code as string).toLowerCase().includes(term)
        )
        .map((m: any) => m.id);

      if (nameCodeMatches.length > 0) {
        // Employee name/code matched — restrict to those members, skip remarks filter
        repoMemberIds = nameCodeMatches;
      } else {
        // No name/code match — keep all members and let repo search remarks
        passSearchToRepo = true;
      }
    }

    const repoQuery: {
      page: number;
      limit: number;
      search?: string;
      memberId?: string;
      dateFrom?: string;
      dateTo?: string;
    } = { page: query.page, limit: query.limit };
    if (passSearchToRepo && query.search !== undefined) repoQuery.search   = query.search;
    if (query.memberId  !== undefined)                  repoQuery.memberId = query.memberId;
    if (query.dateFrom  !== undefined)                  repoQuery.dateFrom = query.dateFrom;
    if (query.dateTo    !== undefined)                  repoQuery.dateTo   = query.dateTo;

    // 3. Paginated entries (no join — enrichment done below via memberMap)
    const { items, total } = await this.repository.getTeamEntriesPaginated(
      workspaceId,
      repoMemberIds,
      repoQuery
    );

    // 4. Enrich each entry with employee info from the pre-fetched memberMap
    const formattedItems = items.map((entry: any) => {
      const emp = memberMap.get(entry.employee_id);
      return {
        id: entry.id,
        date: entry.date,
        calls: entry.calls ?? 0,
        meetings: entry.meetings ?? 0,
        site_visits: entry.site_visits ?? 0,
        re_visits: entry.re_visits ?? 0,
        walk_ins: entry.walk_ins ?? 0,
        drops: entry.drops ?? 0,
        rnr: entry.rnr ?? 0,
        bookings: entry.bookings ?? 0,
        follow_ups: entry.follow_ups ?? 0,
        remarks: entry.remarks ?? "",
        created_at: entry.created_at,
        updated_at: entry.updated_at,
        employeeId: entry.employee_id,
        employeeName: emp?.fullName ?? "Unknown",
        employeeCode: emp?.employeeCode ?? "—"
      };
    });

    // 5. Return members list for the filter dropdown
    const memberList = teamMembers.map((m: any) => ({
      id: m.id,
      fullName: m.full_name,
      employeeCode: m.employee_code
    }));

    return {
      items: formattedItems,
      total,
      teamName: team.team_name,
      members: memberList
    };
  }
}
