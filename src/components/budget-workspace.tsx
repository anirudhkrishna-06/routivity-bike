"use client";
/* eslint-disable react-hooks/set-state-in-effect */

import { useEffect, useMemo, useState } from "react";
import { ChevronDown, Pencil, TrendingDown, TrendingUp } from "lucide-react";
import { rupeesToPaise } from "@/lib/money";
import { LoadingScreen } from "./loading-screen";

type Trip = { startDate: string; endDate: string; currency: string };
type Expense = { expenseDate: string; amountPaise: number; category: string; description?: string | null; reversedAt: string | null };
type Budget = { id: string; category: string; ruleType: string; effectiveFrom: string; amountPaise: number; plannedPaise: number; actualPaise: number; status: string };
type Data = { expenses: Expense[]; budgets: Budget[]; budgetSummary: Budget[]; today: string; forecast?: { projectedPaise: number; label: string } | null };

const labels: Record<string, string> = { FOOD: "Food", STAY: "Stay", PRE_REQ: "Pre-trip", FUEL: "Fuel", PARKING_TOLLS: "Parking & tolls", EXPLORATION: "Experiences", SHOPPING: "Shopping", MISCELLANEOUS: "Other" };
const categories = Object.keys(labels);
const money = (v: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(v / 100);
const dateLabel = (v: string) => new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short" }).format(new Date(`${v}T12:00:00Z`));

function dates(start: string, end: string) {
  const out: string[] = [];
  for (let cursor = new Date(`${start}T00:00:00Z`), last = new Date(`${end}T00:00:00Z`); cursor <= last; cursor.setUTCDate(cursor.getUTCDate() + 1)) out.push(cursor.toISOString().slice(0, 10));
  return out;
}

function readCachedBudget(tripId: string) {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`routivity-budget-${tripId}`) || window.localStorage.getItem(`routivity-money-${tripId}`);
    if (!raw) return null;
    const cached = JSON.parse(raw) as Data;
    return cached.budgetSummary && cached.expenses ? cached : null;
  } catch { return null; }
}

export function BudgetWorkspace({ tripId, trip, onAddExpense }: { tripId: string; trip: Trip; onAddExpense: () => void }) {
  const cached = readCachedBudget(tripId);
  const [data, setData] = useState<Data | undefined>(cached || undefined);
  const [view, setView] = useState<"days" | "overall">("days");
  const [showPast, setShowPast] = useState(false);
  const [editing, setEditing] = useState<Budget>();
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(() => !cached);
  const [error, setError] = useState("");

  async function load() {
    try {
      const response = await fetch(`/api/trips/${tripId}/money`, { cache: "no-store" });
      if (!response.ok) throw new Error("Unable to load budget");
      const next = await response.json() as Data;
      setData(next); setError("");
      window.localStorage.setItem(`routivity-budget-${tripId}`, JSON.stringify(next));
    } catch (caught) {
      if (!data) setError(caught instanceof Error ? caught.message : "Unable to load budget");
    } finally { setLoading(false); }
  }

  useEffect(() => {
    void load();
    const onRefresh = () => { void load(); };
    window.addEventListener("routivity-refresh", onRefresh);
    return () => window.removeEventListener("routivity-refresh", onRefresh);
  }, [tripId]);

  const preTrip = useMemo(() => {
    if (!data) return undefined;
    const expenses = data.expenses.filter((x) => !x.reversedAt && x.expenseDate < trip.startDate);
    return { expenses, actual: expenses.reduce((sum, x) => sum + x.amountPaise, 0) };
  }, [data, trip.startDate]);

  const dayRows = useMemo(() => {
    if (!data) return [];
    const grouped = new Map(data.expenses.filter((x) => !x.reversedAt).map((x) => [x.expenseDate, [] as Expense[]]));
    data.expenses.filter((x) => !x.reversedAt).forEach((x) => grouped.set(x.expenseDate, [...(grouped.get(x.expenseDate) || []), x]));
    return dates(trip.startDate, trip.endDate).map((date, index) => {
      const expenses = grouped.get(date) || [];
      const actual = expenses.reduce((sum, x) => sum + x.amountPaise, 0);
      const planned = data.budgetSummary.filter((b) => b.ruleType === "PER_DAY" && b.effectiveFrom <= date).reduce((sum, b) => sum + b.amountPaise, 0);
      return { date, number: index + 1, actual, planned, expenses, past: date < data.today, here: date === data.today };
    }).filter((x) => showPast || !x.past || x.here).sort((a, b) => Number(b.here) - Number(a.here) || a.date.localeCompare(b.date));
  }, [data, trip, showPast]);

  const totals = useMemo(() => ({
    planned: (data?.budgetSummary || []).reduce((sum, budget) => sum + budget.plannedPaise, 0),
    actual: (data?.expenses || []).reduce((sum, expense) => sum + (expense.reversedAt ? 0 : expense.amountPaise), 0),
  }), [data]);
  if (!data && loading) return <LoadingScreen inline label="Loading budget" />;
  if (!data) return <section className="budget-workspace rise-in"><div className="budget-error">{error || "Budget unavailable"}</div></section>;

  return <section className="budget-workspace rise-in">
    <div className="workspace-heading"><div><h1>The Budget</h1><p>Actual ledger activity and imported plan</p></div></div>
    <div className="budget-hero"><div><span>TRACKED SO FAR</span><strong>{money(totals.actual)}</strong><small>of {money(totals.planned)} planned</small></div><div className={totals.actual > totals.planned ? "budget-status over" : "budget-status"}>{totals.actual > totals.planned ? <TrendingUp size={15}/> : <TrendingDown size={15}/>} {totals.actual > totals.planned ? "Needs attention" : "On track"}</div><i><em style={{ width: `${Math.min(100, totals.planned ? totals.actual / totals.planned * 100 : 0)}%` }}/></i></div>
    <div className="budget-tabs"><button className={view === "days" ? "selected" : ""} onClick={() => setView("days")}>DAY WISE</button><button className={view === "overall" ? "selected" : ""} onClick={() => setView("overall")}>OVERALL</button></div>
    {view === "days" ? <>
      <button className="past-toggle" onClick={() => setShowPast((x) => !x)}><ChevronDown size={15} className={showPast ? "rotated" : ""}/> {showPast ? "Hide past days" : "Reveal past days"}</button>
      {preTrip?.expenses.length ? <article className="day-budget-card pre-trip-budget-card"><div className="day-card-top"><div><span>BEFORE THE TRIP</span><h3>Pre-trip spending</h3></div><b>{money(preTrip.actual)}</b></div><div className="day-card-foot"><span>{preTrip.expenses.length} {preTrip.expenses.length === 1 ? "expense" : "expenses"}</span><span>Before Day 1</span></div><div className="day-expense-chips">{preTrip.expenses.slice(0, 5).map((expense, i) => <span key={`${expense.expenseDate}-${i}`}>{labels[expense.category] || expense.category} · {money(expense.amountPaise)}</span>)}</div></article> : null}
      <div className="day-budget-list">{dayRows.map((day) => <article className={`day-budget-card ${day.here ? "current" : ""}`} key={day.date}>{day.here && <span className="you-are-here">YOU ARE HERE</span>}<div className="day-card-top"><div><span>DAY {day.number}</span><h3>{dateLabel(day.date)}</h3></div><b>{money(day.actual)}</b></div><div className="day-meter"><i style={{ width: `${Math.min(100, day.planned ? day.actual / day.planned * 100 : day.actual ? 100 : 0)}%` }}/></div><div className="day-card-foot"><span>{day.expenses.length ? `${day.expenses.length} actual ${day.expenses.length === 1 ? "spend" : "spends"}` : "No spend logged yet"}</span><span>{day.planned ? `${money(day.planned)} day plan` : "Plan not set"}</span></div>{day.expenses.length > 0 && <div className="day-expense-chips">{day.expenses.slice(0, 3).map((expense, i) => <span key={`${expense.expenseDate}-${i}`}>{labels[expense.category] || expense.category} · {money(expense.amountPaise)}</span>)}</div>}</article>)}</div>
    </> : <OverallBudget tripId={tripId} budgets={data.budgetSummary} editing={editing} setEditing={setEditing} onSaved={() => { setEditing(undefined); setMessage("Budget updated"); void load(); }} message={message}/>}</section>;
}

function OverallBudget({ tripId, budgets, editing, setEditing, onSaved, message }: { tripId: string; budgets: Budget[]; editing?: Budget; setEditing: (value?: Budget) => void; onSaved: () => void; message: string }) {
  const [category, setCategory] = useState(editing?.category || "FOOD");
  const [type, setType] = useState(editing?.ruleType || "PER_DAY");
  const [amount, setAmount] = useState(editing ? String(editing.amountPaise / 100) : "");
  const [from, setFrom] = useState(editing?.effectiveFrom || "");
  useEffect(() => { setCategory(editing?.category || "FOOD"); setType(editing?.ruleType || "PER_DAY"); setAmount(editing ? String(editing.amountPaise / 100) : ""); setFrom(editing?.effectiveFrom || ""); }, [editing]);
  async function save() { if (!amount || !from) return; const result = await fetch(`/api/trips/${tripId}/budget`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ category, ruleType: type, amountPaise: rupeesToPaise(amount), effectiveFrom: from, ruleId: editing?.id, idempotencyKey: crypto.randomUUID() }) }); if (result.ok) onSaved(); }
  return <div className="overall-budget"><div className="budget-section-heading"><div><span className="section-label">PLAN CONTROLS</span><h2>Rules from your trip plan</h2></div><span className="estimate-label">Editable</span></div>{budgets.map((b) => <div className="overall-row" key={b.id}><div className="category-dot"/><div><b>{labels[b.category] || b.category}</b><small>{b.ruleType.replace("_", " ")} · from {dateLabel(b.effectiveFrom)}</small></div><strong>{money(b.amountPaise)}<small>{b.ruleType === "PER_DAY" ? "/ day" : " total"}</small></strong><button className="icon-button" onClick={() => setEditing(b)} aria-label={`Edit ${labels[b.category] || b.category}`}><Pencil size={15}/></button></div>)}<div className="budget-editor"><div className="section-label">{editing ? "EDIT RULE" : "ADD RULE"}</div><div className="budget-editor-grid"><select value={category} onChange={(e) => setCategory(e.target.value)}>{categories.map((x) => <option key={x} value={x}>{labels[x]}</option>)}</select><select value={type} onChange={(e) => setType(e.target.value)}><option value="PER_DAY">Per day</option><option value="PER_NIGHT">Per night</option><option value="TOTAL">Trip total</option></select><input inputMode="decimal" placeholder="Amount in ₹" value={amount} onChange={(e) => setAmount(e.target.value)}/><input type="date" value={from} onChange={(e) => setFrom(e.target.value)}/><button className="small-button primary-small" onClick={() => void save()}>{editing ? "Update" : "Save"}</button></div>{editing && <button className="text-button" onClick={() => setEditing(undefined)}>Cancel edit</button>}{message && <small className="budget-message">{message}</small>}</div></div>;
}
