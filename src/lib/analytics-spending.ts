export type AnalyticsExpense = {
  expenseDate: string;
  amountPaise: number;
  category: string;
  reversedAt: string | null;
};

export type AnalyticsBudgetRule = {
  id: string;
  category: string;
  ruleType: string;
  amountPaise: number;
  effectiveFrom: string;
  plannedPaise?: number;
};

export type AnalyticsPayload = {
  trip: { startDate: string; endDate: string };
  money: {
    expenses: AnalyticsExpense[];
    budgets: AnalyticsBudgetRule[];
    budgetSummary: AnalyticsBudgetRule[];
  };
};

export type DailyCategory = { actual: number; expected: number };
export type SpendingDay = {
  date: string;
  number: number;
  categories: Record<string, DailyCategory>;
  actual: number;
  expected: number;
  cumulativeCategories: Record<string, DailyCategory>;
  cumulativeActual: number;
  cumulativeExpected: number;
};

export const expenseCategories = [
  "FOOD",
  "STAY",
  "PRE_REQ",
  "FUEL",
  "PARKING_TOLLS",
  "EXPLORATION",
  "SHOPPING",
  "MISCELLANEOUS",
];

function tripDates(start: string, end: string) {
  const result: string[] = [];
  for (
    let date = new Date(`${start}T00:00:00Z`), last = new Date(`${end}T00:00:00Z`);
    date <= last;
    date.setUTCDate(date.getUTCDate() + 1)
  ) {
    result.push(date.toISOString().slice(0, 10));
  }
  return result;
}

function distribute(total: number, days: string[]) {
  const result = new Map<string, number>();
  if (!days.length || total <= 0) return result;
  const base = Math.floor(total / days.length);
  let remainder = total - base * days.length;
  for (const date of days) {
    result.set(date, base + (remainder > 0 ? 1 : 0));
    if (remainder > 0) remainder -= 1;
  }
  return result;
}

function addCategoryAmount(
  categoriesByDate: Map<string, Map<string, number>>,
  date: string,
  category: string,
  amount: number,
) {
  const values = categoriesByDate.get(date);
  if (values) values.set(category, (values.get(category) || 0) + amount);
}

export function buildSpendingDays(data: AnalyticsPayload): SpendingDay[] {
  const dates = tripDates(data.trip.startDate, data.trip.endDate);
  const allCategories = [...new Set([
    ...expenseCategories,
    ...data.money.expenses.map((expense) => expense.category),
    ...data.money.budgets.map((rule) => rule.category),
  ])];
  const actualByDate = new Map<string, Map<string, number>>();
  const expectedByDate = new Map<string, Map<string, number>>();
  dates.forEach((date) => {
    actualByDate.set(date, new Map());
    expectedByDate.set(date, new Map());
  });

  for (const expense of data.money.expenses) {
    if (expense.reversedAt || !actualByDate.has(expense.expenseDate)) continue;
    addCategoryAmount(actualByDate, expense.expenseDate, expense.category, expense.amountPaise);
  }

  const summaryById = new Map(data.money.budgetSummary.map((rule) => [rule.id, rule]));
  for (const rule of data.money.budgets) {
    const applicableDates = dates.filter(
      (date) => date >= rule.effectiveFrom && date <= data.trip.endDate,
    );
    if (rule.ruleType === "PER_DAY") {
      applicableDates.forEach((date) =>
        addCategoryAmount(expectedByDate, date, rule.category, rule.amountPaise),
      );
      continue;
    }
    if (rule.ruleType === "PER_NIGHT") {
      applicableDates
        .filter((date) => date < data.trip.endDate)
        .forEach((date) => addCategoryAmount(expectedByDate, date, rule.category, rule.amountPaise));
      continue;
    }
    const plannedTotal =
      rule.ruleType === "DERIVED"
        ? summaryById.get(rule.id)?.plannedPaise || 0
        : rule.amountPaise;
    const allocations = distribute(plannedTotal, applicableDates);
    allocations.forEach((amount, date) =>
      addCategoryAmount(expectedByDate, date, rule.category, amount),
    );
  }

  const cumulativeByCategory = new Map<string, DailyCategory>();
  allCategories.forEach((category) => cumulativeByCategory.set(category, { actual: 0, expected: 0 }));
  let cumulativeActual = 0;
  let cumulativeExpected = 0;

  return dates.map((date, index) => {
    const dayCategories: Record<string, DailyCategory> = {};
    let actual = 0;
    let expected = 0;
    allCategories.forEach((category) => {
      const actualAmount = actualByDate.get(date)?.get(category) || 0;
      const expectedAmount = expectedByDate.get(date)?.get(category) || 0;
      dayCategories[category] = { actual: actualAmount, expected: expectedAmount };
      actual += actualAmount;
      expected += expectedAmount;
      const cumulative = cumulativeByCategory.get(category)!;
      cumulative.actual += actualAmount;
      cumulative.expected += expectedAmount;
    });
    cumulativeActual += actual;
    cumulativeExpected += expected;
    return {
      date,
      number: index + 1,
      categories: dayCategories,
      actual,
      expected,
      cumulativeCategories: Object.fromEntries(
        [...cumulativeByCategory].map(([category, value]) => [category, { ...value }]),
      ),
      cumulativeActual,
      cumulativeExpected,
    };
  });
}

export function spendingPercentage(actual: number, expected: number) {
  return expected > 0 ? Math.round((actual / expected) * 100) : null;
}

export function spendingPaceStatus(actual: number, expected: number) {
  if (expected <= 0) return actual > 0 ? "No budget set" : "No budget";
  if (actual > expected) return "Over budget";
  if (actual >= expected * 0.8) return "Near budget";
  return "On track";
}
