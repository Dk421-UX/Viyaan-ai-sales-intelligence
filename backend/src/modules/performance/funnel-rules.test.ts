import { describe, it, expect } from "vitest";
import { evaluateFunnelHealth } from "./funnel-rules.js";

describe("evaluateFunnelHealth", () => {
  const defaultTargets = {
    calls: 30,
    meetings: 3,
    site_visits: 1,
    bookings: 1,
    follow_ups: 10
  };

  it("handles insufficient activity data", () => {
    const result = evaluateFunnelHealth(
      { calls: 2, meetings: 0, site_visits: 0, bookings: 0, follow_ups: 0 },
      defaultTargets
    );
    expect(result.level).toBe("Insufficient Data");
    expect(result.score).toBe(10);
    expect(result.confidence).toBe("Low");
    expect(result.confidenceReason).toContain("Additional customer activity is required");
  });

  it("identifies Basic Performer level", () => {
    const result = evaluateFunnelHealth(
      { calls: 15, meetings: 1, site_visits: 1, bookings: 0, follow_ups: 5 },
      defaultTargets
    );
    expect(result.level).toBe("Basic Performer");
    expect(result.score).toBeGreaterThanOrEqual(15);
    expect(result.score).toBeLessThanOrEqual(35);
  });

  it("identifies Good Performer level", () => {
    const result = evaluateFunnelHealth(
      { calls: 30, meetings: 3, site_visits: 2, bookings: 1, follow_ups: 8 },
      defaultTargets
    );
    expect(result.level).toBe("Good Performer");
    expect(result.score).toBeGreaterThanOrEqual(35);
    expect(result.score).toBeLessThanOrEqual(75);
  });

  it("identifies Elite Performer level", () => {
    const result = evaluateFunnelHealth(
      { calls: 45, meetings: 5, site_visits: 3, bookings: 2, follow_ups: 12 },
      defaultTargets
    );
    expect(result.level).toBe("Elite Performer");
    expect(result.score).toBeGreaterThanOrEqual(75);
    expect(result.score).toBeLessThanOrEqual(100);
  });

  it("flags Unusual Progression scenario (Scenario A)", () => {
    const result = evaluateFunnelHealth(
      { calls: 50, meetings: 0, site_visits: 5, bookings: 5, follow_ups: 5 },
      defaultTargets
    );
    expect(result.warnings).toContain("Unusual progression");
    expect(result.confidence).toBe("Low");
    expect(result.confidenceReason).toContain("Recommend AGM review");
  });

  it("flags Weak Closing scenario (Scenario B)", () => {
    const result = evaluateFunnelHealth(
      { calls: 50, meetings: 3, site_visits: 2, bookings: 0, follow_ups: 8 },
      defaultTargets
    );
    expect(result.warnings).toContain("Weak closing");
  });

  it("flags Inconsistent Progression scenario (Scenario C)", () => {
    const result = evaluateFunnelHealth(
      { calls: 15, meetings: 0, site_visits: 40, bookings: 0, follow_ups: 5 },
      defaultTargets
    );
    expect(result.warnings).toContain("Inconsistent progression");
    expect(result.confidence).toBe("Low");
  });

  it("flags Broken/Stopped Funnel scenario (Scenario D)", () => {
    const result = evaluateFunnelHealth(
      { calls: 30, meetings: 0, site_visits: 0, bookings: 0, follow_ups: 0 },
      defaultTargets
    );
    expect(result.warnings).toContain("Progression stopped");
  });
});
