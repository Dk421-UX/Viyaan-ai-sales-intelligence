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
export function evaluateFunnelHealth(
  metrics: FunnelMetrics,
  targets: FunnelTargets
): FunnelEvaluationResult {
  const calls = Number(metrics.calls ?? 0);
  const meetings = Number(metrics.meetings ?? 0);
  const site_visits = Number(metrics.site_visits ?? 0);
  const re_visits = Number(metrics.re_visits ?? 0);
  const walk_ins = Number(metrics.walk_ins ?? 0);
  const bookings = Number(metrics.bookings ?? 0);
  const follow_ups = Number(metrics.follow_ups ?? 0);

  // Fallback targets if missing or zero
  const t_calls = Number(targets.calls || 30);
  const t_meetings = Number(targets.meetings || 3);
  const t_site_visits = Number(targets.site_visits || 1);
  const t_bookings = Number(targets.bookings || 1);
  const t_follow_ups = Number(targets.follow_ups || 10);

  // 1. Check for Insufficient Data
  const totalActivity = calls + meetings + site_visits + re_visits + walk_ins + bookings + follow_ups;
  if (calls < 5 && totalActivity < 8) {
    return {
      score: 10,
      level: "Insufficient Data",
      warnings: [],
      confidence: "Low",
      confidenceReason: "Additional customer activity is required before reliable performance evaluation.",
      gatedBreakdown: { calls: 0, meetings: 0, site_visits: 0, bookings: 0, follow_ups: 0 }
    };
  }

  // Define total mid-funnel and site visit numbers (including walk_ins/re_visits)
  const totalMidFunnel = meetings + walk_ins + re_visits;
  const totalSiteVisits = site_visits + walk_ins + re_visits;

  // 2. Compute Volume Achievements capped at 1.0
  const a_calls = Math.min(1.0, calls / t_calls);
  const a_meetings = Math.min(1.0, meetings / t_meetings);
  const a_site_visits = Math.min(1.0, site_visits / t_site_visits);
  const a_bookings = Math.min(1.0, bookings / t_bookings);
  const a_follow_ups = Math.min(1.0, follow_ups / t_follow_ups);

  // 3. Funnel Progression Gating Multipliers
  // Call-to-Mid-funnel conversion: Expect at least 5% call-to-opportunity conversion
  let gate_meetings = 1.0;
  if (calls > 0) {
    gate_meetings = Math.min(1.0, (totalMidFunnel / calls) / 0.05);
  } else if (totalMidFunnel === 0) {
    gate_meetings = 0.0;
  }

  // Mid-funnel-to-Site Visit conversion: Expect at least 20% conversion
  let gate_site_visits = 1.0;
  if (totalMidFunnel > 0) {
    gate_site_visits = Math.min(1.0, (totalSiteVisits / totalMidFunnel) / 0.20);
  } else if (calls > 0) {
    // If no direct meetings but calls exists, check call-to-site-visit ratio (expect at least 2%)
    gate_site_visits = Math.min(1.0, (totalSiteVisits / calls) / 0.02);
  } else if (totalSiteVisits === 0) {
    gate_site_visits = 0.0;
  }

  // Site Visit-to-Booking conversion: Expect at least 10% conversion
  let gate_bookings = 1.0;
  if (totalSiteVisits > 0) {
    gate_bookings = Math.min(1.0, (bookings / totalSiteVisits) / 0.10);
  } else if (bookings === 0) {
    gate_bookings = 0.0;
  }

  // Apply sequential progression gating
  const f_calls = a_calls;
  const f_meetings = a_meetings * gate_meetings;
  const f_site_visits = a_site_visits * gate_site_visits;
  const f_bookings = a_bookings * gate_bookings;
  const f_follow_ups = a_follow_ups;

  // Weighted average of gated scores
  const w_calls = 15;
  const w_meetings = 20;
  const w_site_visits = 15;
  const w_bookings = 20;
  const w_follow_ups = 15;

  const totalWeight = w_calls + w_meetings + w_site_visits + w_bookings + w_follow_ups;
  const weightedSum = (f_calls * w_calls) + 
                      (f_meetings * w_meetings) + 
                      (f_site_visits * w_site_visits) + 
                      (f_bookings * w_bookings) + 
                      (f_follow_ups * w_follow_ups);

  let rawFunnelScore = (weightedSum / totalWeight) * 100;

  // 4. Business Validation & Warnings
  const warnings: string[] = [];
  let confidence: "High" | "Medium" | "Low" = "High";
  let confidenceReason: string | null = null;
  let multiplier = 1.0;

  // Scenario A: Unusual progression (site visit to booking conversion rate is >= 80% with bookings >= 2)
  if (bookings > 0 && totalSiteVisits > 0 && (bookings / totalSiteVisits) >= 0.8) {
    warnings.push("Unusual progression");
    confidence = "Low";
    confidenceReason = "Lower confidence. Recommend AGM review.";
    multiplier *= 0.80;
  }

  // Scenario B: Weak closing (healthy calls/site visits but 0 bookings)
  if (calls >= t_calls && totalSiteVisits >= t_site_visits * 2 && bookings === 0) {
    warnings.push("Weak closing");
    multiplier *= 0.70;
  }

  // Scenario C: Inconsistent progression (e.g., extremely low calls relative to site visits)
  if (totalSiteVisits > calls * 2 && calls > 0) {
    warnings.push("Inconsistent progression");
    confidence = "Low";
    confidenceReason = "Business progression is inconsistent.";
    multiplier *= 0.85;
  }

  // Scenario D: Broken funnel (progression stopped entirely at calls)
  if (calls > 0 && totalMidFunnel === 0 && totalSiteVisits === 0 && bookings === 0) {
    warnings.push("Progression stopped");
    multiplier *= 0.35;
  }

  const finalFunnelScore = Math.min(100, Math.max(0, rawFunnelScore * multiplier));

  // 5. Determine Performance Classification Range
  let level: "Elite Performer" | "Good Performer" | "Basic Performer" | "Low Performer" = "Low Performer";
  let minScore = 0;
  let maxScore = 15;

  // Level 3: Elite Performer
  if (
    calls >= t_calls * 1.5 &&
    totalSiteVisits >= t_site_visits * 3 &&
    bookings >= t_bookings * 2 &&
    follow_ups >= t_follow_ups * 1.2 &&
    !warnings.includes("Unusual progression") &&
    !warnings.includes("Inconsistent progression")
  ) {
    level = "Elite Performer";
    minScore = 75;
    maxScore = 100;
  }
  // Level 2: Good Performer
  else if (
    calls >= t_calls &&
    totalSiteVisits >= t_site_visits * 2 &&
    bookings >= t_bookings &&
    follow_ups >= t_follow_ups * 0.8 &&
    !warnings.includes("Progression stopped")
  ) {
    level = "Good Performer";
    minScore = 35;
    maxScore = 75;
  }
  // Level 1: Basic Performer
  else if (
    calls >= t_calls * 0.5 &&
    totalSiteVisits >= t_site_visits &&
    follow_ups >= t_follow_ups * 0.5
  ) {
    level = "Basic Performer";
    minScore = 15;
    maxScore = 35;
  }

  // Map the calculated score to the level's range
  const range = maxScore - minScore;
  const scaledScore = minScore + (finalFunnelScore / 100) * range;

  return {
    score: Math.round(scaledScore * 100) / 100,
    level,
    warnings,
    confidence,
    confidenceReason,
    gatedBreakdown: {
      calls: Math.round(f_calls * 100),
      meetings: Math.round(f_meetings * 100),
      site_visits: Math.round(f_site_visits * 100),
      bookings: Math.round(f_bookings * 100),
      follow_ups: Math.round(f_follow_ups * 100)
    }
  };
}
