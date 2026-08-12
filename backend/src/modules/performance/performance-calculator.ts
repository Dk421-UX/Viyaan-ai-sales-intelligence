export interface KpiRecord {
  id?: string;
  workspace_id?: string;
  kpi_name: string;
  description?: string | null;
  category: string;
  target_value: number;
  weight: number;
  unit?: string;
  status: string;
  effective_date?: string;
}

export interface PerformanceInput {
  calls?: number | null;
  meetings?: number | null;
  site_visits?: number | null;
  re_visits?: number | null;
  walk_ins?: number | null;
  follow_ups?: number | null;
  bookings?: number | null;
  drops?: number | null;
  rnr?: number | null;
}

export const POSITIVE_CATEGORIES = new Set([
  "calls",
  "meetings",
  "site_visits",
  "re_visits",
  "walk_ins",
  "follow_ups",
  "bookings"
]);

export const QUALITY_CATEGORIES = new Set([
  "rnr",
  "drops"
]);

/**
 * Safely parse and sanitize metric value.
 * Rejects negative numbers, NaN, Infinity, and defaults to 0.
 */
export function sanitizeMetricValue(val: any): number {
  if (val === null || val === undefined) return 0;
  const num = Number(val);
  if (isNaN(num) || !isFinite(num) || num < 0) return 0;
  return Math.floor(num);
}

export interface PerformanceResult {
  overallScore: number;
  level: "Elite Performer" | "Good Performer" | "Basic Performer" | "Low Performer" | "Insufficient Data";
  status: "Critical" | "Needs Improvement" | "Developing" | "Good" | "Strong";
  kpiBreakdown: Record<string, {
    category: string;
    actual: number;
    target: number;
    weight: number;
    achievement: number;
    score: number;
  }>;
}

/**
 * Authoritative sales performance scoring function.
 * 
 * Formula:
 * - achievement = min(actual / target, 1.0)
 * - contribution = achievement * weight
 * - overallScore = sum(contributions) / sum(applicable positive weights) * 100
 * 
 * Rules:
 * - 0 activity = exactly 0% (if all positive metrics are 0)
 * - Target = 0 protection: excluded from denominator, remaining weights renormalized
 * - RNR and Drops are diagnostic indicators only (weight = 0 in performance calculation)
 */
export function calculateEmployeePerformance(
  entries: PerformanceInput[],
  activeKpis: KpiRecord[]
): PerformanceResult {
  // 1. Aggregate actuals across entries
  const aggregatedActuals = {
    calls: 0,
    meetings: 0,
    site_visits: 0,
    re_visits: 0,
    walk_ins: 0,
    follow_ups: 0,
    bookings: 0,
    drops: 0,
    rnr: 0
  };

  entries.forEach(entry => {
    aggregatedActuals.calls += sanitizeMetricValue(entry.calls);
    aggregatedActuals.meetings += sanitizeMetricValue(entry.meetings);
    aggregatedActuals.site_visits += sanitizeMetricValue(entry.site_visits);
    aggregatedActuals.re_visits += sanitizeMetricValue(entry.re_visits);
    aggregatedActuals.walk_ins += sanitizeMetricValue(entry.walk_ins);
    aggregatedActuals.follow_ups += sanitizeMetricValue(entry.follow_ups);
    aggregatedActuals.bookings += sanitizeMetricValue(entry.bookings);
    aggregatedActuals.drops += sanitizeMetricValue(entry.drops);
    aggregatedActuals.rnr += sanitizeMetricValue(entry.rnr);
  });

  // 2. Absolute zero-activity rule check
  const totalPositiveActuals =
    aggregatedActuals.calls +
    aggregatedActuals.meetings +
    aggregatedActuals.site_visits +
    aggregatedActuals.re_visits +
    aggregatedActuals.walk_ins +
    aggregatedActuals.follow_ups +
    aggregatedActuals.bookings;

  // Pre-filter active KPIs to resolve target values and weights
  // In case of duplicate KPIs of the same category, we group them.
  // The targets and weights are aggregated per KPI category.
  const kpiMap = new Map<string, KpiRecord[]>();
  activeKpis.forEach(kpi => {
    if (kpi.status !== "active") return;
    const list = kpiMap.get(kpi.category) || [];
    list.push(kpi);
    kpiMap.set(kpi.category, list);
  });

  // 3. If zero activity, return immediately
  if (totalPositiveActuals === 0) {
    const kpiBreakdown: Record<string, any> = {};
    activeKpis.forEach(kpi => {
      kpiBreakdown[kpi.kpi_name] = {
        category: kpi.category,
        actual: 0,
        target: Number(kpi.target_value),
        weight: Number(kpi.weight),
        achievement: 0,
        score: 0
      };
    });

    return {
      overallScore: 0,
      level: "Low Performer",
      status: "Critical",
      kpiBreakdown
    };
  }

  // 4. Calculate metric achievements and contributions
  // We compute achievement per KPI entry, but we renormalize based on the total target
  // for the category if multiple KPIs map to the same category.
  let weightedSum = 0;
  let applicableWeightSum = 0;
  const kpiBreakdown: Record<string, any> = {};

  activeKpis.forEach(kpi => {
    if (kpi.status !== "active") return;
    const cat = kpi.category;
    const catKey = cat as keyof typeof aggregatedActuals;
    const actual = aggregatedActuals[catKey] ?? 0;
    
    // Sum targets for this category to compute total period target
    // If there is only one entry per day, target is target_value * entries.length
    const dayTarget = Number(kpi.target_value ?? 0);
    const target = dayTarget * entries.length;
    const weight = Number(kpi.weight ?? 0);

    let achievement = 0;
    let weightedScore = 0;

    if (POSITIVE_CATEGORIES.has(cat)) {
      if (target > 0) {
        achievement = Math.min(1.0, actual / target);
        weightedScore = achievement * weight;
        
        weightedSum += weightedScore;
        applicableWeightSum += weight;
      } else {
        // Target is 0, so this specific KPI is excluded from weight sum
        achievement = 0;
        weightedScore = 0;
      }
    } else {
      // Diagnostic/Negative categories are not rewarded
      achievement = target > 0 ? Math.min(1.0, actual / target) : 0;
      weightedScore = 0;
    }

    kpiBreakdown[kpi.kpi_name] = {
      category: cat,
      actual,
      target,
      weight,
      achievement: Math.round(achievement * 100),
      score: Math.round(weightedScore * 100) / 100
    };
  });

  // Calculate overall score (cap at 100, floor at 0)
  let rawScore = applicableWeightSum > 0 ? (weightedSum / applicableWeightSum) * 100 : 0;
  const overallScore = Math.min(100, Math.max(0, Math.round(rawScore * 100) / 100));

  // Determine Level and Status Bands
  let level: "Elite Performer" | "Good Performer" | "Basic Performer" | "Low Performer" | "Insufficient Data" = "Low Performer";
  let status: "Critical" | "Needs Improvement" | "Developing" | "Good" | "Strong" = "Critical";

  // Score Status Bands:
  // 0–19   = Critical
  // 20–39  = Needs Improvement
  // 40–59  = Developing
  // 60–79  = Good
  // 80–100 = Strong
  if (overallScore >= 80) {
    level = "Elite Performer";
    status = "Strong";
  } else if (overallScore >= 60) {
    level = "Good Performer";
    status = "Good";
  } else if (overallScore >= 40) {
    level = "Basic Performer";
    status = "Developing";
  } else if (overallScore >= 20) {
    level = "Basic Performer";
    status = "Needs Improvement";
  } else {
    level = "Low Performer";
    status = "Critical";
  }

  return {
    overallScore,
    level,
    status,
    kpiBreakdown
  };
}
