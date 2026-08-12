export interface FunnelMetrics {
  calls: number;
  meetings: number;
  site_visits: number;
  re_visits?: number;
  walk_ins?: number;
  drops?: number;
  rnr?: number;
  bookings: number;
  follow_ups: number;
}

export interface FunnelTargets {
  calls: number;
  meetings: number;
  site_visits: number;
  bookings: number;
  follow_ups: number;
}

export interface FunnelEvaluationResult {
  score: number;
  level: "Elite Performer" | "Good Performer" | "Basic Performer" | "Low Performer" | "Insufficient Data";
  warnings: string[];
  confidence: "High" | "Medium" | "Low";
  confidenceReason: string | null;
  gatedBreakdown: {
    calls: number;
    meetings: number;
    site_visits: number;
    bookings: number;
    follow_ups: number;
  };
}

/**
 * Evaluates the sales performance of a single day or period using the complete sales funnel.
 * Uses progression gating, conversion benchmarks, and business validations.
 */
import { calculateEmployeePerformance, KpiRecord } from "./performance-calculator.js";

export function evaluateFunnelHealth(
  metrics: FunnelMetrics,
  targets: FunnelTargets
): FunnelEvaluationResult {
  const activeKpis: KpiRecord[] = [
    { kpi_name: "Calls", category: "calls", target_value: targets.calls || 30, weight: 15, status: "active" },
    { kpi_name: "Meetings", category: "meetings", target_value: targets.meetings || 3, weight: 20, status: "active" },
    { kpi_name: "Site Visits", category: "site_visits", target_value: targets.site_visits || 1, weight: 15, status: "active" },
    { kpi_name: "Bookings", category: "bookings", target_value: targets.bookings || 1, weight: 20, status: "active" },
    { kpi_name: "Customer Follow-ups", category: "follow_ups", target_value: targets.follow_ups || 10, weight: 15, status: "active" }
  ];

  if (metrics.re_visits !== undefined) {
    activeKpis.push({ kpi_name: "Re-visits", category: "re_visits", target_value: 1, weight: 15, status: "active" });
  }
  if (metrics.walk_ins !== undefined) {
    activeKpis.push({ kpi_name: "Walk-ins", category: "walk_ins", target_value: 2, weight: 10, status: "active" });
  }

  const result = calculateEmployeePerformance([metrics], activeKpis);

  return {
    score: result.overallScore,
    level: result.level,
    warnings: [],
    confidence: "High",
    confidenceReason: null,
    gatedBreakdown: {
      calls: result.kpiBreakdown["Calls"]?.achievement ?? 0,
      meetings: result.kpiBreakdown["Meetings"]?.achievement ?? 0,
      site_visits: result.kpiBreakdown["Site Visits"]?.achievement ?? 0,
      bookings: result.kpiBreakdown["Bookings"]?.achievement ?? 0,
      follow_ups: result.kpiBreakdown["Customer Follow-ups"]?.achievement ?? 0
    }
  };
}

