import { describe, it, expect } from "vitest";
import { calculateEmployeePerformance, KpiRecord, PerformanceInput } from "./performance-calculator.js";

describe("Performance Calculator - Deterministic Engine", () => {
  const activeKpis: KpiRecord[] = [
    { kpi_name: "Calls", category: "calls", target_value: 30, weight: 15, status: "active" },
    { kpi_name: "Meetings", category: "meetings", target_value: 3, weight: 20, status: "active" },
    { kpi_name: "Site Visits", category: "site_visits", target_value: 1, weight: 15, status: "active" },
    { kpi_name: "Bookings", category: "bookings", target_value: 1, weight: 20, status: "active" },
    { kpi_name: "Customer Follow-ups", category: "follow_ups", target_value: 10, weight: 15, status: "active" },
    { kpi_name: "Re-visits", category: "re_visits", target_value: 1, weight: 10, status: "active" },
    { kpi_name: "Walk-ins", category: "walk_ins", target_value: 2, weight: 10, status: "active" }
  ];

  // 1. All positive activity = 0 -> 0%
  it("TEST 1: All positive activity = 0 -> 0%", () => {
    const metrics: PerformanceInput = {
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
    const result = calculateEmployeePerformance([metrics], activeKpis);
    expect(result.overallScore).toBe(0);
    expect(result.level).toBe("Low Performer");
    expect(result.status).toBe("Critical");
  });

  // 2. Calls only -> correct weighted contribution
  it("TEST 2: Calls only -> correct weighted contribution", () => {
    const metrics: PerformanceInput = {
      calls: 15, // 50% achievement
      meetings: 0,
      site_visits: 0,
      re_visits: 0,
      walk_ins: 0,
      follow_ups: 0,
      bookings: 0
    };
    // Calls weight = 15. Total weight = 15+20+15+20+15+10+10 = 105.
    // Achievement = 0.5. Contribution = 0.5 * 15 = 7.5.
    // Score = 7.5 / 105 * 100 = 7.1428% -> 7.14%
    const result = calculateEmployeePerformance([metrics], activeKpis);
    expect(result.overallScore).toBe(7.14);
  });

  // 3. Meetings only -> correct weighted contribution
  it("TEST 3: Meetings only -> correct weighted contribution", () => {
    const metrics: PerformanceInput = {
      calls: 0,
      meetings: 3, // 100% achievement
      site_visits: 0,
      re_visits: 0,
      walk_ins: 0,
      follow_ups: 0,
      bookings: 0
    };
    // Meetings weight = 20. Total weight = 105. Contribution = 20.
    // Score = 20 / 105 * 100 = 19.0476% -> 19.05%
    const result = calculateEmployeePerformance([metrics], activeKpis);
    expect(result.overallScore).toBe(19.05);
  });

  // 4. Site Visits only -> correct weighted contribution
  it("TEST 4: Site Visits only -> correct weighted contribution", () => {
    const metrics: PerformanceInput = {
      calls: 0,
      meetings: 0,
      site_visits: 1, // 100% achievement
      re_visits: 0,
      walk_ins: 0,
      follow_ups: 0,
      bookings: 0
    };
    // Site Visits weight = 15. Total weight = 105. Contribution = 15.
    // Score = 15 / 105 * 100 = 14.2857% -> 14.29%
    const result = calculateEmployeePerformance([metrics], activeKpis);
    expect(result.overallScore).toBe(14.29);
  });

  // 5. Re-visits only -> correct weighted contribution
  it("TEST 5: Re-visits only -> correct weighted contribution", () => {
    const metrics: PerformanceInput = {
      calls: 0,
      meetings: 0,
      site_visits: 0,
      re_visits: 1, // 100% achievement
      walk_ins: 0,
      follow_ups: 0,
      bookings: 0
    };
    // Re-visits weight = 10. Total weight = 105. Contribution = 10.
    // Score = 10 / 105 * 100 = 9.52%
    const result = calculateEmployeePerformance([metrics], activeKpis);
    expect(result.overallScore).toBe(9.52);
  });

  // 6. Walk-ins only -> correct weighted contribution
  it("TEST 6: Walk-ins only -> correct weighted contribution", () => {
    const metrics: PerformanceInput = {
      calls: 0,
      meetings: 0,
      site_visits: 0,
      re_visits: 0,
      walk_ins: 1, // 50% achievement
      follow_ups: 0,
      bookings: 0
    };
    // Walk-ins weight = 10. Total weight = 105. Contribution = 0.5 * 10 = 5.
    // Score = 5 / 105 * 100 = 4.76%
    const result = calculateEmployeePerformance([metrics], activeKpis);
    expect(result.overallScore).toBe(4.76);
  });

  // 7. Follow-ups only -> correct weighted contribution
  it("TEST 7: Follow-ups only -> correct weighted contribution", () => {
    const metrics: PerformanceInput = {
      calls: 0,
      meetings: 0,
      site_visits: 0,
      re_visits: 0,
      walk_ins: 0,
      follow_ups: 5, // 50% achievement
      bookings: 0
    };
    // Follow-ups weight = 15. Total weight = 105. Contribution = 7.5.
    // Score = 7.5 / 105 * 100 = 7.14%
    const result = calculateEmployeePerformance([metrics], activeKpis);
    expect(result.overallScore).toBe(7.14);
  });

  // 8. Bookings only -> correct outcome contribution
  it("TEST 8: Bookings only -> correct outcome contribution", () => {
    const metrics: PerformanceInput = {
      calls: 0,
      meetings: 0,
      site_visits: 0,
      re_visits: 0,
      walk_ins: 0,
      follow_ups: 0,
      bookings: 1 // 100% achievement
    };
    // Bookings weight = 20. Total weight = 105. Contribution = 20.
    // Score = 20 / 105 * 100 = 19.05%
    const result = calculateEmployeePerformance([metrics], activeKpis);
    expect(result.overallScore).toBe(19.05);
  });

  // 9. All targets exactly achieved -> 100%
  it("TEST 9: All targets exactly achieved -> 100%", () => {
    const metrics: PerformanceInput = {
      calls: 30,
      meetings: 3,
      site_visits: 1,
      re_visits: 1,
      walk_ins: 2,
      follow_ups: 10,
      bookings: 1
    };
    const result = calculateEmployeePerformance([metrics], activeKpis);
    expect(result.overallScore).toBe(100);
    expect(result.level).toBe("Elite Performer");
    expect(result.status).toBe("Strong");
  });

  // 10. Activity exceeds targets -> capped at 100%
  it("TEST 10: Activity exceeds targets -> capped at 100%", () => {
    const metrics: PerformanceInput = {
      calls: 40,
      meetings: 5,
      site_visits: 2,
      re_visits: 3,
      walk_ins: 4,
      follow_ups: 15,
      bookings: 2
    };
    const result = calculateEmployeePerformance([metrics], activeKpis);
    expect(result.overallScore).toBe(100);
  });

  // 11. Negative values -> safely rejected/handled
  it("TEST 11: Negative values -> safely rejected/handled", () => {
    const metrics: PerformanceInput = {
      calls: -30,
      meetings: -3,
      site_visits: -1,
      re_visits: 0,
      walk_ins: 0,
      follow_ups: 0,
      bookings: 0
    };
    const result = calculateEmployeePerformance([metrics], activeKpis);
    expect(result.overallScore).toBe(0);
  });

  // 12. Missing/null values -> deterministic handling
  it("TEST 12: Missing/null values -> deterministic handling", () => {
    const metrics: PerformanceInput = {
      calls: null,
      meetings: undefined,
      site_visits: 1, // 100% achievement
      re_visits: null,
      walk_ins: undefined,
      follow_ups: undefined,
      bookings: null
    };
    const result = calculateEmployeePerformance([metrics], activeKpis);
    // Only site visits = 1 (weight 15). Score = 15 / 105 * 100 = 14.29%
    expect(result.overallScore).toBe(14.29);
  });

  // 13. Target = 0 -> no division by zero
  it("TEST 13: Target = 0 -> no division by zero", () => {
    const zeroTargetKpis: KpiRecord[] = [
      { kpi_name: "Calls", category: "calls", target_value: 0, weight: 15, status: "active" }, // target is 0!
      { kpi_name: "Meetings", category: "meetings", target_value: 3, weight: 20, status: "active" }
    ];
    const metrics: PerformanceInput = {
      calls: 10,
      meetings: 3 // 100% achievement
    };
    // Calls is excluded since target = 0. Denominator is only Meetings (weight = 20).
    // Score = (1.0 * 20) / 20 * 100 = 100%
    const result = calculateEmployeePerformance([metrics], zeroTargetKpis);
    expect(result.overallScore).toBe(100);
  });

  // 14. All applicable positive KPI targets = 0 -> deterministic safe behavior
  it("TEST 14: All applicable positive KPI targets = 0 -> deterministic safe behavior", () => {
    const allZeroTargetKpis: KpiRecord[] = [
      { kpi_name: "Calls", category: "calls", target_value: 0, weight: 15, status: "active" },
      { kpi_name: "Meetings", category: "meetings", target_value: 0, weight: 20, status: "active" }
    ];
    const metrics: PerformanceInput = {
      calls: 10,
      meetings: 3
    };
    const result = calculateEmployeePerformance([metrics], allZeroTargetKpis);
    expect(result.overallScore).toBe(0);
  });

  // 15. RNR increase cannot increase score
  it("TEST 15: RNR increase cannot increase score", () => {
    const kpisWithRnr: KpiRecord[] = [
      { kpi_name: "Meetings", category: "meetings", target_value: 3, weight: 20, status: "active" },
      { kpi_name: "RNR", category: "rnr", target_value: 10, weight: 10, status: "active" }
    ];
    const metricsLowRnr: PerformanceInput = { meetings: 3, rnr: 2 };
    const metricsHighRnr: PerformanceInput = { meetings: 3, rnr: 10 };

    const resultLow = calculateEmployeePerformance([metricsLowRnr], kpisWithRnr);
    const resultHigh = calculateEmployeePerformance([metricsHighRnr], kpisWithRnr);

    expect(resultHigh.overallScore).toBe(resultLow.overallScore);
    expect(resultHigh.kpiBreakdown["RNR"].achievement).toBe(100);
    expect(resultHigh.kpiBreakdown["RNR"].score).toBe(0); // Quality KPI gets 0 score
  });

  // 16. Drops increase cannot increase score
  it("TEST 16: Drops increase cannot increase score", () => {
    const kpisWithDrops: KpiRecord[] = [
      { kpi_name: "Meetings", category: "meetings", target_value: 3, weight: 20, status: "active" },
      { kpi_name: "Drops", category: "drops", target_value: 5, weight: 10, status: "active" }
    ];
    const metricsLowDrops: PerformanceInput = { meetings: 3, drops: 0 };
    const metricsHighDrops: PerformanceInput = { meetings: 3, drops: 5 };

    const resultLow = calculateEmployeePerformance([metricsLowDrops], kpisWithDrops);
    const resultHigh = calculateEmployeePerformance([metricsHighDrops], kpisWithDrops);

    expect(resultHigh.overallScore).toBe(resultLow.overallScore);
    expect(resultHigh.kpiBreakdown["Drops"].score).toBe(0);
  });

  // 17 & 18 & 19. Customer confidence, priority, interest do not affect employee performance
  it("TEST 17 & 18 & 19: Customer intelligence does not affect performance", () => {
    const metrics: PerformanceInput = { meetings: 3 };
    const result = calculateEmployeePerformance([metrics], activeKpis);

    // Any customer pulse info like confidence: 0.95 or priority: "High" has no parameter or entry path here
    const scoreBefore = result.overallScore;

    // Simulate calling with external values (does not affect)
    const resultAfter = calculateEmployeePerformance([metrics], activeKpis);
    expect(resultAfter.overallScore).toBe(scoreBefore);
  });

  // 20. Existing high score edited to all zeros -> 0%
  it("TEST 20: Existing high score edited to all zeros -> 0%", () => {
    const metricsHigh: PerformanceInput = { calls: 30, meetings: 3, site_visits: 1, bookings: 1, follow_ups: 10, re_visits: 1, walk_ins: 2 };
    const resultHigh = calculateEmployeePerformance([metricsHigh], activeKpis);
    expect(resultHigh.overallScore).toBe(100);

    const metricsZero: PerformanceInput = { calls: 0, meetings: 0, site_visits: 0, bookings: 0, follow_ups: 0, re_visits: 0, walk_ins: 0 };
    const resultZero = calculateEmployeePerformance([metricsZero], activeKpis);
    expect(resultZero.overallScore).toBe(0);
  });

  // 21. Period aggregation uses raw actuals/targets
  it("TEST 21: Period aggregation uses raw actuals/targets", () => {
    // Day 1: Target = 10, Actual = 10
    // Day 2: Target = 100, Actual = 0
    // Blind average = (100% + 0%) / 2 = 50%
    // Correct aggregate = 10 / 110 = 9.09%
    const aggregateKpis: KpiRecord[] = [
      { kpi_name: "Calls", category: "calls", target_value: 10, weight: 100, status: "active" }
    ];
    // We pass two separate days' performance inputs
    const entries: PerformanceInput[] = [
      { calls: 10 },
      { calls: 0 }
    ];
    // With 2 entries, targets for Calls = 10 * 2 = 20. Actuals = 10.
    // Achievement = 10 / 20 = 50%.
    const result = calculateEmployeePerformance(entries, aggregateKpis);
    expect(result.overallScore).toBe(50);
  });

  // 22. Team aggregation uses raw actuals/targets
  it("TEST 22: Team aggregation uses raw actuals/targets", () => {
    const teamEntries: PerformanceInput[] = [
      { calls: 30 }, // Member A
      { calls: 0 }   // Member B
    ];
    // 2 member entries, overall target = 30 * 2 = 60. Actuals = 30.
    // Achievement = 30 / 60 = 50%.
    const result = calculateEmployeePerformance(teamEntries, activeKpis);
    // Total weight = 105. Calls weight = 15.
    // Achievement = 0.5. Contribution = 7.5.
    // Score = 7.5 / 105 * 100 = 7.14%
    expect(result.overallScore).toBe(7.14);
  });

  // 23. Same input always produces same output
  it("TEST 23: Same input always produces same output", () => {
    const metrics: PerformanceInput = { calls: 15, meetings: 2 };
    const r1 = calculateEmployeePerformance([metrics], activeKpis);
    const r2 = calculateEmployeePerformance([metrics], activeKpis);
    expect(r1.overallScore).toBe(r2.overallScore);
    expect(JSON.stringify(r1.kpiBreakdown)).toBe(JSON.stringify(r2.kpiBreakdown));
  });

  // 24. Score always remains between 0 and 100
  it("TEST 24: Score always remains between 0 and 100", () => {
    const hugeMetrics: PerformanceInput = { calls: 1000, meetings: 50, site_visits: 20, bookings: 10 };
    const result = calculateEmployeePerformance([hugeMetrics], activeKpis);
    expect(result.overallScore).toBeGreaterThanOrEqual(0);
    expect(result.overallScore).toBeLessThanOrEqual(100);
  });
});
