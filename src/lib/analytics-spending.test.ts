import { describe, expect, it } from "vitest";
import {
  buildSpendingDays,
  spendingPaceStatus,
  spendingPercentage,
  type AnalyticsPayload,
} from "./analytics-spending";

const payload: AnalyticsPayload = {
  trip: { startDate: "2026-12-01", endDate: "2026-12-03" },
  money: {
    expenses: [
      { expenseDate: "2026-12-01", amountPaise: 50000, category: "FOOD", reversedAt: null },
      { expenseDate: "2026-12-02", amountPaise: 75000, category: "FOOD", reversedAt: null },
      { expenseDate: "2026-12-02", amountPaise: 900000, category: "FOOD", reversedAt: "2026-12-02T10:00:00Z" },
    ],
    budgets: [
      { id: "food-daily", category: "FOOD", ruleType: "PER_DAY", amountPaise: 100000, effectiveFrom: "2026-12-02", plannedPaise: 200000 },
      { id: "stay-night", category: "STAY", ruleType: "PER_NIGHT", amountPaise: 200000, effectiveFrom: "2026-12-01", plannedPaise: 400000 },
      { id: "fuel-total", category: "FUEL", ruleType: "TOTAL", amountPaise: 1001, effectiveFrom: "2026-12-01", plannedPaise: 1001 },
      { id: "fuel-derived", category: "PARKING_TOLLS", ruleType: "DERIVED", amountPaise: 0, effectiveFrom: "2026-12-01", plannedPaise: 0 },
    ],
    budgetSummary: [
      { id: "food-daily", category: "FOOD", ruleType: "PER_DAY", amountPaise: 100000, effectiveFrom: "2026-12-02", plannedPaise: 200000 },
      { id: "stay-night", category: "STAY", ruleType: "PER_NIGHT", amountPaise: 200000, effectiveFrom: "2026-12-01", plannedPaise: 400000 },
      { id: "fuel-total", category: "FUEL", ruleType: "TOTAL", amountPaise: 1001, effectiveFrom: "2026-12-01", plannedPaise: 1001 },
      { id: "fuel-derived", category: "PARKING_TOLLS", ruleType: "DERIVED", amountPaise: 0, effectiveFrom: "2026-12-01", plannedPaise: 600 },
    ],
  },
};

describe("daily spending analysis", () => {
  it("compares actual and expected by day and cumulatively, excluding reversed expenses", () => {
    const [dayOne, dayTwo, dayThree] = buildSpendingDays(payload);

    expect(dayOne.categories.FOOD).toEqual({ actual: 50000, expected: 0 });
    expect(dayTwo.categories.FOOD).toEqual({ actual: 75000, expected: 100000 });
    expect(dayTwo.cumulativeCategories.FOOD).toEqual({ actual: 125000, expected: 100000 });
    expect(dayTwo.cumulativeActual).toBe(125000);
    expect(dayThree.cumulativeCategories.FOOD).toEqual({ actual: 125000, expected: 200000 });
    expect(dayOne.categories.STAY.expected).toBe(200000);
    expect(dayThree.categories.STAY.expected).toBe(0);
    expect([dayOne, dayTwo, dayThree].reduce((sum, day) => sum + day.categories.FUEL.expected, 0)).toBe(1001);
    expect(dayThree.cumulativeCategories.PARKING_TOLLS.expected).toBe(600);
  });

  it("reports percentages and budget pace for categories with and without a budget", () => {
    expect(spendingPercentage(125000, 100000)).toBe(125);
    expect(spendingPercentage(10, 0)).toBeNull();
    expect(spendingPaceStatus(70000, 100000)).toBe("On track");
    expect(spendingPaceStatus(85000, 100000)).toBe("Near budget");
    expect(spendingPaceStatus(110000, 100000)).toBe("Over budget");
    expect(spendingPaceStatus(100, 0)).toBe("No budget set");
  });
});
