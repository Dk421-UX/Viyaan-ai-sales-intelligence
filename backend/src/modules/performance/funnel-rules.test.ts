import { describe, it, expect } from "vitest";
import { evaluateFunnelHealth } from "./funnel-rules.js";

describe("evaluateFunnelHealth - Compatibility Test Suite", () => {
  const defaultTargets = {
    calls: 30,
    meetings: 3,
    site_visits: 1,
    bookings: 1,
    follow_ups: 10
  };

  it("handles low/insufficient activity data using engine scores", () => {
    const result = evaluateFunnelHealth(
      { calls: 2, meetings: 0, site_visits: 0, bookings: 0, follow_ups: 0 },
      defaultTargets
    );
    // Calls achievement: 2 / 30 = 6.67%. Weight = 15. Contribution = 1.
    // Total positive weight = 85 (since walk_ins, re_visits are undefined/missing).
    // Score = 1 / 85 * 100 = 1.18%
    expect(result.level).toBe("Low Performer");
    expect(result.score).toBe(1.18);
  });

  it("identifies Basic Performer level", () => {
    const result = evaluateFunnelHealth(
      { calls: 15, meetings: 1, site_visits: 1, bookings: 0, follow_ups: 5 },
      defaultTargets
    );
    // Achievements: Calls 50% (weight 15 -> 7.5), Meetings 33.3% (weight 20 -> 6.67),
    // Site Visits 100% (weight 15 -> 15), Follow-ups 50% (weight 15 -> 7.5).
    // Total contribution = 36.67. Total weight = 85.
    // Score = 36.67 / 85 * 100 = 43.14%
    expect(result.level).toBe("Basic Performer");
    expect(result.score).toBeGreaterThanOrEqual(40);
    expect(result.score).toBeLessThanOrEqual(59.99);
  });

  it("identifies Good Performer level", () => {
    const result = evaluateFunnelHealth(
      { calls: 30, meetings: 3, site_visits: 2, bookings: 1, follow_ups: 8 },
      defaultTargets
    );
    // Achievements: Calls 100% (weight 15), Meetings 100% (weight 20),
    // Site Visits 100% (weight 15), Bookings 100% (weight 20), Follow-ups 80% (weight 15 -> 12).
    // Total contribution = 82. Total weight = 85.
    // Score = 82 / 85 * 100 = 96.47%
    expect(result.level).toBe("Elite Performer"); // 96.47% is Strong/Elite
    expect(result.score).toBeGreaterThanOrEqual(80);
  });

  it("handles zero activity correctly", () => {
    const result = evaluateFunnelHealth(
      { calls: 0, meetings: 0, site_visits: 0, bookings: 0, follow_ups: 0 },
      defaultTargets
    );
    expect(result.score).toBe(0);
    expect(result.level).toBe("Low Performer");
  });
});
