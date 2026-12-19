import { expect, it } from "vitest";
import { computeStats } from "../../shared/stats.js";

const rec = (o) => ({ status: "Student", level: "Master", sessions: ["Workshops"], lunch: "yes", checkedInAt: null, ...o });

it("counts totals and breakdowns", () => {
  const s = computeStats([
    rec({ checkedInAt: "2026-11-11T08:10:00Z" }),
    rec({ status: "Professional", level: null, lunch: "no", sessions: ["Keynotes & conferences", "Workshops"] }),
    rec({}),
  ]);
  expect(s.registered).toBe(3);
  expect(s.checkedIn).toBe(1);
  expect(s.byStatus).toEqual({ Student: { total: 2, checkedIn: 1 }, Professional: { total: 1, checkedIn: 0 } });
  expect(s.bySession.Workshops.total).toBe(3);
  expect(s.byLunch.yes.total).toBe(2);
  expect(s.byLevel.Master.total).toBe(2);
  expect(s.arrivals).toEqual([{ slot: "2026-11-11T08:00:00.000Z", count: 1 }]);
});

it("handles an empty list", () => {
  expect(computeStats([])).toEqual({ registered: 0, checkedIn: 0, byStatus: {}, bySession: {}, byLunch: {}, byLevel: {}, arrivals: [] });
});
