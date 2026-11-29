"use client";
/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { CheckCircle2, Clock3, MapPin, RefreshCw } from "lucide-react";
import { ParentAccessScreen } from "./parent-access-screen";
import { ParentItinerary } from "./parent-itinerary";
import { ParentLiveContainer } from "./parent-live-container";
import { ParentLocationMap } from "./parent-location-map";

type Payload = { trip: { name: string; startDate: string; endDate: string; timezone: string }; days: { dayNumber: number; date: string; location: string | null }[]; activities: never[]; location: { latitude: string; longitude: string; accuracyMeters: number | null; recordedAt: string; locality: string | null } | null };

export function TripWatchPage({ shareToken }: { shareToken: string }) {
  const [payload, setPayload] = useState<Payload>();
  const [access, setAccess] = useState<"checking" | "required" | "ready" | "unavailable">("checking");
  const [refreshing, setRefreshing] = useState(false);
  const payloadRef = useRef<Payload | undefined>(undefined);
  const requestRef = useRef(false);
  const [syncState, setSyncState] = useState<"live" | "retrying">("live");
  const load = useCallback(async () => {
    if (requestRef.current) return;
    requestRef.current = true;
    try {
      const response = await fetch(`/api/trip-watch/${shareToken}`, { cache: "no-store" });
      if (response.status === 401) { setAccess("required"); return; }
      if (!response.ok) throw new Error("Unable to refresh the private journey view.");
      const next = await response.json() as Payload;
      payloadRef.current = next;
      setPayload(next);
      setAccess("ready");
      setSyncState("live");
    } catch {
      if (payloadRef.current) setSyncState("retrying");
      else setAccess("unavailable");
    } finally {
      requestRef.current = false;
    }
  }, [shareToken]);
  useEffect(() => { void load(); const refresh = () => { if (document.visibilityState === "visible") void load(); }; const timer = setInterval(refresh, 15000); document.addEventListener("visibilitychange", refresh); window.addEventListener("focus", refresh); return () => { clearInterval(timer); document.removeEventListener("visibilitychange", refresh); window.removeEventListener("focus", refresh); }; }, [load]);
  async function refresh() { setRefreshing(true); try { await load(); } finally { setRefreshing(false); } }
  if (access === "checking") return <main className="trip-watch-loading"><span />Preparing the private journey view…</main>;
  if (access === "required") return <ParentAccessScreen shareToken={shareToken} onAccess={() => void load()} />;
  if (access === "unavailable" || !payload) return <main className="trip-watch-loading"><h1>This private link is unavailable.</h1><p>It may have expired or been revoked. Please ask the trip member for a new link.</p></main>;
  const destination = payload.days.find((day) => day.location)?.location || payload.trip.name;
  const tripStarted = new Intl.DateTimeFormat("en-CA", { timeZone: payload.trip.timezone }).format(new Date()) >= payload.trip.startDate;
  const startLabel = new Intl.DateTimeFormat("en-IN", { timeZone: payload.trip.timezone, day: "numeric", month: "short", year: "numeric" }).format(new Date(`${payload.trip.startDate}T12:00:00Z`));
  const locationMessage = !tripStarted
    ? { title: `Live location starts on ${startLabel}`, description: "The itinerary is available now. Location sharing will begin automatically when the trip starts." }
    : payload.location
      ? { title: "Live location is active", description: "The map shows the latest location stamp shared by a trip member. Routivity does not continuously track anyone." }
      : { title: "Waiting for the first location stamp", description: "Location sharing is enabled for the trip. The latest position will appear here once a member opens Routivity during the trip." };
  return <main className="trip-watch-page"><header className="trip-watch-brand"><Image src="/logo.png" alt="Routivity" width={150} height={54} priority /><span className={`trip-watch-sync-state ${syncState === "retrying" ? "retrying" : ""}`} aria-live="polite">{syncState === "retrying" ? "Reconnecting…" : "Live updates"}</span><button type="button" className={`trip-watch-refresh ${refreshing ? "refreshing" : ""}`} onClick={() => void refresh()} disabled={refreshing} aria-label="Refresh journey" title="Refresh journey"><RefreshCw size={14} /></button></header><div className="trip-watch-content"><ParentLiveContainer trip={payload.trip} activities={payload.activities as never[]} /><section className={`trip-watch-location-banner ${tripStarted ? "started" : "scheduled"}`}><span className="trip-watch-location-banner-icon">{tripStarted ? payload.location ? <CheckCircle2 size={18} /> : <MapPin size={18} /> : <Clock3 size={18} />}</span><div><b>{locationMessage.title}</b><p>{locationMessage.description}</p></div></section><ParentLocationMap location={tripStarted ? payload.location : null} destination={destination} /><ParentItinerary days={payload.days} activities={payload.activities as never[]} startDate={payload.trip.startDate} endDate={payload.trip.endDate} timezone={payload.trip.timezone} /></div><footer className="trip-watch-footer">Shared privately by a Routivity trip member · read-only</footer></main>;
}
