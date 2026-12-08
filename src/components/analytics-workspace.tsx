"use client";
/* eslint-disable react-hooks/set-state-in-effect */

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Settings2 } from "lucide-react";
import Link from "next/link";
import {
  buildSpendingDays,
  expenseCategories,
  spendingPaceStatus,
  spendingPercentage,
  type AnalyticsPayload,
} from "@/lib/analytics-spending";

type Payload = AnalyticsPayload & {
  trip: { name: string; startDate: string; endDate: string; timezone: string };
  money: {
    expenses: AnalyticsPayload["money"]["expenses"];
    budgets: AnalyticsPayload["money"]["budgets"];
    budgetSummary: AnalyticsPayload["money"]["budgetSummary"];
    today: string;
  };
};

const categoryLabels: Record<string, string> = {
  FOOD: "Food",
  STAY: "Stay",
  PRE_REQ: "Pre-trip",
  FUEL: "Fuel",
  PARKING_TOLLS: "Parking & tolls",
  EXPLORATION: "Experiences",
  SHOPPING: "Shopping",
  MISCELLANEOUS: "Other",
};
const categories = [...expenseCategories];
const money = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value / 100);
const dayLabel = (value: string) =>
  new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${value}T12:00:00Z`));

function BudgetCoveragePie({
  title,
  actual,
  budget,
  detail,
}: {
  title: string;
  actual: number;
  budget: number;
  detail: string;
}) {
  const percent = spendingPercentage(actual, budget);
  const covered = percent === null ? 0 : Math.min(percent, 100);
  const circumference = 2 * Math.PI * 42;
  const coveredLength = circumference * covered / 100;
  const remaining = Math.max(0, budget - actual);

  return (
    <article className="budget-coverage-chart">
      <div className="budget-coverage-heading">
        <b>{title}</b>
        <small>{detail}</small>
      </div>
      <div
        className="budget-coverage-visual"
        role="img"
        aria-label={
          budget > 0
            ? `${title}: ${money(actual)} spent of ${money(budget)} budget, ${percent}% covered`
            : `${title}: ${money(actual)} spent, no budget set`
        }
      >
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle className="budget-coverage-track" cx="50" cy="50" r="42" />
          {budget > 0 && (
            <circle
              className={`budget-coverage-fill ${actual > budget ? "over" : ""}`}
              cx="50"
              cy="50"
              r="42"
              strokeDasharray={`${coveredLength} ${circumference - coveredLength}`}
            />
          )}
        </svg>
        <span className="budget-coverage-center">
          <b>{percent === null ? "—" : `${percent}%`}</b>
          <small>{percent === null ? "No budget" : "covered"}</small>
        </span>
      </div>
      <div className="budget-coverage-values">
        <span><i className="coverage-spent-key" />Spent <b>{money(actual)}</b></span>
        <span><i className="coverage-remaining-key" />Remaining <b>{budget > 0 ? money(remaining) : "—"}</b></span>
      </div>
      {actual > budget && budget > 0 && (
        <p className="budget-coverage-over">Over budget by {money(actual - budget)}</p>
      )}
      {budget <= 0 && actual > 0 && (
        <p className="budget-coverage-over">No budget set for this period.</p>
      )}
    </article>
  );
}

export function AnalyticsWorkspace({
  tripId,
  onOpenSettings,
}: {
  tripId: string;
  onOpenSettings: () => void;
}) {
  const [data, setData] = useState<Payload>();
  const [error, setError] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [period, setPeriod] = useState<"daily" | "cumulative">("cumulative");

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/trips/${tripId}/dashboard`, { cache: "no-store" });
      const body = (await response.json()) as Payload & { error?: string };
      if (!response.ok || body.error) throw new Error(body.error || "Unable to load spending analytics.");
      setData(body);
      setError("");
      setSelectedDate((current) => current || body.money.today || body.trip.startDate);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load spending analytics.");
    }
  }, [tripId]);

  useEffect(() => {
    void load();
    window.addEventListener("routivity-refresh", load);
    return () => window.removeEventListener("routivity-refresh", load);
  }, [load]);

  const days = useMemo(() => (data ? buildSpendingDays(data) : []), [data]);
  const analysisCategories = useMemo(
    () => [...new Set([
      ...categories,
      ...(data?.money.expenses.map((expense) => expense.category) || []),
      ...(data?.money.budgets.map((rule) => rule.category) || []),
    ])],
    [data],
  );
  const selectedIndex = Math.max(
    0,
    days.findIndex((day) => day.date === selectedDate),
  );
  const selectedDay = days[selectedIndex];
  const actualThroughSelectedDay = selectedDay?.cumulativeActual || 0;
  const expectedThroughSelectedDay = selectedDay?.cumulativeExpected || 0;
  const pace = spendingPercentage(actualThroughSelectedDay, expectedThroughSelectedDay);
  const displayedDays = days;
  const chartMaximum = Math.max(
    1,
    ...displayedDays.map((day) =>
      categoryFilter === "ALL"
        ? period === "daily" ? day.expected : day.cumulativeExpected
        : period === "daily"
          ? day.categories[categoryFilter]?.expected || 0
          : day.cumulativeCategories[categoryFilter]?.expected || 0,
    ),
    ...displayedDays.map((day) =>
      categoryFilter === "ALL"
        ? period === "daily" ? day.actual : day.cumulativeActual
        : period === "daily"
          ? day.categories[categoryFilter]?.actual || 0
          : day.cumulativeCategories[categoryFilter]?.actual || 0,
    ),
  );
  const categoryRows = analysisCategories.map((category) => {
    const daily = selectedDay?.categories[category] || { actual: 0, expected: 0 };
    const cumulative = selectedDay?.cumulativeCategories[category] || { actual: 0, expected: 0 };
    return { category, ...daily, cumulative, percent: spendingPercentage(cumulative.actual, cumulative.expected) };
  });
  const totalExpected = days.at(-1)?.cumulativeExpected || 0;
  const totalActual = days.at(-1)?.cumulativeActual || 0;
  const spendThroughLabel = selectedDay ? `Through Day ${selectedDay.number}` : "Trip spend";

  return (
    <section className="analytics-workspace rise-in">
      <div className="workspace-heading">
        <div>
          <h1>Spending pace</h1>
          <p>Compare your actual expenses with the trip plan, day by day.</p>
        </div>
      </div>

      {error && !data ? (
        <div className="analytics-error" role="alert">{error}</div>
      ) : !data ? (
        <div className="analytics-loading" aria-label="Loading analytics">
          <span /><span /><span />
        </div>
      ) : (
        <>
          <div className="analytics-kpis spending-kpis">
            <div>
              <span>ACTUAL · {spendThroughLabel.toUpperCase()}</span>
              <b>{money(actualThroughSelectedDay)}</b>
              <small>Trip total: {money(totalActual)}</small>
            </div>
            <div>
              <span>EXPECTED · {spendThroughLabel.toUpperCase()}</span>
              <b>{money(expectedThroughSelectedDay)}</b>
              <small>Trip plan: {money(totalExpected)}</small>
            </div>
            <div className={`spending-pace ${spendingPaceStatus(actualThroughSelectedDay, expectedThroughSelectedDay).toLowerCase().replaceAll(" ", "-")}`}>
              <span>SPENDING PACE</span>
              <b>{pace === null ? "—" : `${pace}%`}</b>
              <small>{spendingPaceStatus(actualThroughSelectedDay, expectedThroughSelectedDay)}</small>
            </div>
          </div>

          <section className="analytics-card budget-coverage-card">
            <div className="spending-section-heading">
              <div>
                <span className="section-label">BUDGET COVERAGE</span>
                <h2>Budget covered</h2>
                <p>See how much of your budget is spent for a day or the full trip.</p>
              </div>
              <div className="spending-controls">
                <div className="spending-toggle" aria-label="Budget coverage period">
                  <button className={period === "daily" ? "selected" : ""} onClick={() => setPeriod("daily")}>Daily</button>
                  <button className={period === "cumulative" ? "selected" : ""} onClick={() => setPeriod("cumulative")}>Cumulative</button>
                </div>
                <label className="spending-category-filter">
                  <span className="sr-only">Select a day for budget coverage</span>
                  <select value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)}>
                    {days.map((day) => (
                      <option key={day.date} value={day.date}>Day {day.number} · {dayLabel(day.date)}</option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
            <div className="budget-coverage-grid">
              <BudgetCoveragePie
                title={selectedDay ? `Day ${selectedDay.number}` : "Selected day"}
                actual={period === "daily" ? selectedDay?.actual || 0 : actualThroughSelectedDay}
                budget={period === "daily" ? selectedDay?.expected || 0 : expectedThroughSelectedDay}
                detail={
                  selectedDay
                    ? period === "daily"
                      ? dayLabel(selectedDay.date)
                      : `Through Day ${selectedDay.number} · ${dayLabel(selectedDay.date)}`
                    : "Choose a trip day"
                }
              />
              <BudgetCoveragePie
                title="Overall trip"
                actual={totalActual}
                budget={totalExpected}
                detail="Full trip budget"
              />
            </div>
          </section>

          <section className="analytics-card spending-trend-card">
            <div className="spending-section-heading">
              <div>
                <span className="section-label">EXPECTED VS ACTUAL</span>
                <h2>Daily spending trend</h2>
                <p>Select a day to inspect its category breakdown.</p>
              </div>
              <div className="spending-controls">
                <div className="spending-toggle" aria-label="Spending period">
                  <button className={period === "daily" ? "selected" : ""} onClick={() => setPeriod("daily")}>Daily</button>
                  <button className={period === "cumulative" ? "selected" : ""} onClick={() => setPeriod("cumulative")}>Cumulative</button>
                </div>
                <label className="spending-category-filter">
                  <span className="sr-only">Filter chart by category</span>
                  <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
                    <option value="ALL">All categories</option>
                    {analysisCategories.map((category) => <option key={category} value={category}>{categoryLabels[category] || category}</option>)}
                  </select>
                </label>
              </div>
            </div>
            <div className="spending-legend"><span><i className="actual-key" />Actual</span><span><i className="expected-key" />Expected</span></div>
            <div className="spending-day-list">
              {displayedDays.map((day) => {
                const actual = categoryFilter === "ALL"
                  ? period === "daily" ? day.actual : day.cumulativeActual
                  : period === "daily"
                    ? day.categories[categoryFilter]?.actual || 0
                    : day.cumulativeCategories[categoryFilter]?.actual || 0;
                const expected = categoryFilter === "ALL"
                  ? period === "daily" ? day.expected : day.cumulativeExpected
                  : period === "daily"
                    ? day.categories[categoryFilter]?.expected || 0
                    : day.cumulativeCategories[categoryFilter]?.expected || 0;
                const isSelected = selectedDay?.date === day.date;
                return (
                  <button
                    type="button"
                    className={`spending-day-row ${isSelected ? "selected" : ""}`}
                    key={day.date}
                    onClick={() => setSelectedDate(day.date)}
                    aria-pressed={isSelected}
                    title={`${dayLabel(day.date)} · Actual ${money(actual)} · Expected ${money(expected)}`}
                  >
                    <span className="spending-day-label"><b>Day {day.number}</b><small>{dayLabel(day.date)}</small></span>
                    <span className="spending-bars">
                      <i className="expected-bar" style={{ width: `${Math.min(100, expected / chartMaximum * 100)}%` }} />
                      <i className={`actual-bar ${actual > expected && expected > 0 ? "over" : ""}`} style={{ width: `${Math.min(100, actual / chartMaximum * 100)}%` }} />
                    </span>
                    <span className="spending-day-value"><b>{money(actual)}</b>{expected > 0 && <small>of {money(expected)}</small>}</span>
                  </button>
                );
              })}
            </div>
            <p className="spending-chart-note">
              {period === "daily" ? "Each bar compares spending on that day." : "Each bar accumulates spending from Day 1 through that day."}
            </p>
          </section>

          <section className="analytics-card category-analysis-card">
            <div className="spending-section-heading">
              <div>
                <span className="section-label">CATEGORY ANALYSIS</span>
                <h2>{selectedDay ? `Day ${selectedDay.number} · ${dayLabel(selectedDay.date)}` : "By category"}</h2>
                <p>Daily spend and cumulative budget usage through the selected day.</p>
              </div>
            </div>
            <div className="category-analysis-list">
              {categoryRows.map((row) => {
                const status = spendingPaceStatus(row.cumulative.actual, row.cumulative.expected);
                return (
                  <article className="category-analysis-row" key={row.category}>
                    <div className="category-analysis-title">
                      <b>{categoryLabels[row.category]}</b>
                      <span className={`category-status ${status.toLowerCase().replaceAll(" ", "-")}`}>{status}</span>
                    </div>
                    <div className="category-analysis-values">
                      <span><small>Today</small><b>{money(row.actual)}</b>{row.expected > 0 && <em>of {money(row.expected)}</em>}</span>
                      <span><small>Cumulative</small><b>{money(row.cumulative.actual)}</b>{row.cumulative.expected > 0 && <em>of {money(row.cumulative.expected)}</em>}</span>
                      <span className="category-percent"><small>Budget used</small><b>{row.percent === null ? "—" : `${row.percent}%`}</b></span>
                    </div>
                    <i className="category-meter"><em className={status.toLowerCase().replaceAll(" ", "-")} style={{ width: `${Math.min(100, row.percent || 0)}%` }} /></i>
                  </article>
                );
              })}
            </div>
            {error && <p className="analytics-inline-error" role="status">{error}</p>}
          </section>
        </>
      )}

      <div className="analytics-actions analytics-actions-bottom">
        <button className="analytics-action-card" onClick={onOpenSettings}><Settings2 size={17} /> <span>Settings</span></button>
        <Link className="analytics-action-card" href={`/trip/${tripId}/activity`}><ArrowUpRight size={17} /> <span>Full activity log</span></Link>
      </div>
    </section>
  );
}
