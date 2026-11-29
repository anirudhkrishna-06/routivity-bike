"use client";
import { useEffect, useMemo, useState } from "react";
import { getTripNow, getOvernightStayDate, type NowActivity } from "@/lib/trip-now";
import { LivelyContainer } from "@/components/lively-container";
import { getLiveCopy } from "@/lib/live-copy";

type Activity = { date: string; dayNumber: number; type: string; title: string; startTime: string | null; endTime: string | null; origin: string | null; destination: string | null; location: string | null; notes: string | null; travelMode: string | null; stayNights: number | null; status: string };

export function ParentLiveContainer({ trip, activities }: { trip: { name: string; startDate: string; endDate: string; timezone: string }; activities: Activity[] }) {
  const [now, setNow] = useState(new Date());
  useEffect(() => { const timer = setInterval(() => setNow(new Date()), 60000); return () => clearInterval(timer); }, []);
  const normalized = useMemo(() => activities.map((item, index) => ({ ...item, id: String(index), type: item.type, status: item.status } as NowActivity)), [activities]);
  const state = getTripNow({ ...trip, activities: normalized, now });
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: trip.timezone, hour: "2-digit", hourCycle: "h23" }).format(now));
  const overnight = hour >= 21 || hour < 6;
  const overnightStayDate = getOvernightStayDate(state.date, hour);
  const stay = overnightStayDate
    ? activities.find((item) => item.type === "STAY" && item.date === overnightStayDate)
    : undefined;
  const showOvernight = Boolean(overnight && stay);
  const isStay = Boolean(showOvernight || state.kind === "stay" || state.activity?.type === "STAY");
  const place = state.activity?.type === "TRAVEL" ? state.activity.destination : state.activity?.location || stay?.location;
  const stayActivity = (showOvernight ? stay : state.activity?.type === "STAY" ? state.activity : undefined) as NowActivity | undefined;
  const copy = getLiveCopy({ audience: "parent", state, place: place || undefined, stay: stayActivity });
  return <LivelyContainer state={state} stay={stayActivity} isStay={isStay} overnight={showOvernight} title={copy.title} description={copy.description} readOnly onDone={() => undefined} onStayDone={() => undefined} />;
}
