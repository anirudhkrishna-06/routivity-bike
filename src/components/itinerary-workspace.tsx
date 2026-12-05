"use client";
/* eslint-disable react-hooks/set-state-in-effect */

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  CalendarPlus,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  MapPin,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  conflict,
  dayDestination,
  freeWindows,
  formatDuration,
  hhmm,
  minutes,
  stayBands,
  suggestSlots,
  type ItineraryActivity,
  type ItineraryDay,
} from "@/lib/itinerary/engine";
import { LoadingScreen } from "./loading-screen";
import { LiveLocationConsent } from "./live-location-consent";
import { getLiveDirectionsUrl } from "@/lib/maps";

type Activity = ItineraryActivity & {
  endTime?: string | null;
  mapsUrl?: string | null;
  viaPoints?: string | null;
  notes?: string | null;
  travelMode?: string | null;
  stayNights?: number | null;
  sortOrder: number;
  distanceKmMilli?: number | null;
  originLat?: number | null;
  originLon?: number | null;
  destinationLat?: number | null;
  destinationLon?: number | null;
  locationLat?: number | null;
  locationLon?: number | null;
};
type Panel = "menu" | "event" | "side" | "day" | "delete" | "conflict" | null;
const initialForm = {
  title: "",
  type: "EXPLORATION",
  date: "",
  startTime: "",
  endTime: "",
  location: "",
  locationLat: "",
  locationLon: "",
  origin: "",
  destination: "",
  notes: "",
  commitment: "PLANNED",
  status: "planned",
  travelMode: "Bike",
  distanceKm: "",
  nights: "1",
  originLat: "",
  originLon: "",
  destinationLat: "",
  destinationLon: "",
  stopEnabled: false,
  stopLocation: "",
  stopLat: "",
  stopLon: "",
  firstDistanceKm: "",
  secondDistanceKm: "",
  durationMinutes: "",
  firstDurationMinutes: "",
  secondDurationMinutes: "",
};

type Place = { label: string; lat: number; lon: number };
type RouteResult = { distanceKm: number; durationMinutes: number | null };

async function calculateRoute(origin: string | { lat: number; lon: number }, destination: string | { lat: number; lon: number }, signal?: AbortSignal): Promise<RouteResult> {
  const response = await fetch("/api/geoapify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({ origin, destination, mode: "motorcycle" }),
  });
  const body = await response.json() as RouteResult & { error?: string };
  if (!response.ok || !body.distanceKm) throw new Error(body.error || "Unable to calculate route");
  return body;
}

function readCachedItinerary(tripId: string) {
  if (typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem(`routivity-itinerary-${tripId}`);
    if (!value) return null;
    const cached = JSON.parse(value) as { activities?: Activity[]; days?: ItineraryDay[] };
    return { activities: cached.activities || [], days: cached.days || [] };
  } catch {
    return null;
  }
}

function currentDayNumber(days: ItineraryDay[], timeZone: string) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());
  return days.find((item) => item.date === today)?.dayNumber || days[0]?.dayNumber || 1;
}

function travelDurationMinutes(distanceKm: number) {
  return Math.max(1, Math.ceil(distanceKm) + Math.floor(distanceKm / 100) * 20);
}

function travelArrival(startTime: string, distanceKm: number, durationMinutes?: number) {
  const start = minutes(startTime) || 0;
  const duration = durationMinutes || travelDurationMinutes(distanceKm);
  const rounded = Math.max(30, Math.round((start + duration) / 30) * 30);
  return { time: hhmm(rounded % (24 * 60)), dayOffset: Math.floor(rounded / (24 * 60)) };
}

function addMinutesToTime(startTime: string, durationMinutes: number) {
  const total = (minutes(startTime) || 0) + durationMinutes;
  const rounded = Math.round(total / 30) * 30;
  return hhmm(rounded % (24 * 60));
}

function PlaceInput({ label, value, context, onChange, onSelect }: { label: string; value: string; context?: string; onChange: (value: string) => void; onSelect: (place: Place) => void }) {
  const [results, setResults] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [selectedValue, setSelectedValue] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const resultsId = useId();

  // Close dropdown when touching or clicking anywhere outside
  useEffect(() => {
    if (!open) return;
    function handleOutside(event: MouseEvent | TouchEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (selectedValue === value) {
      setResults([]);
      setLoading(false);
      setOpen(false);
      return;
    }
    if (value.trim().length < 2) { setResults([]); setLoading(false); return; }
    const controller = new AbortController();
    setLoading(true);
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ text: value });
      if (context?.trim()) params.set("context", context.trim());
      fetch(`/api/geoapify?${params.toString()}`, { signal: controller.signal })
        .then((response) => response.json() as Promise<{ features?: { properties?: { formatted?: string; name?: string; lat?: number; lon?: number } }[] }>)
        .then((body) => setResults((body.features || []).flatMap((feature) => {
          const item = feature.properties;
          return item?.formatted && item.lat !== undefined && item.lon !== undefined ? [{ label: item.formatted, lat: item.lat, lon: item.lon }] : [];
        })))
        .catch(() => { if (!controller.signal.aborted) setResults([]); })
        .finally(() => { if (!controller.signal.aborted) { setLoading(false); setOpen(true); } });
    }, 280);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [value, context, selectedValue]);

  function handleUseManual() {
    setSelectedValue(value);
    setResults([]);
    setLoading(false);
    setOpen(false);
  }

  return (
    <div className="place-field" ref={containerRef}>
      <label>
        {label}
        <span className="place-input-wrap">
          <input
            role="combobox"
            aria-controls={resultsId}
            aria-expanded={open && results.length > 0}
            value={value}
            autoComplete="off"
            placeholder={context ? `Search in ${context} or type manually` : "Enter place name"}
            onFocus={() => { if (results.length > 0 || value.trim().length >= 2) setOpen(true); }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleUseManual();
              }
            }}
            onChange={(event) => {
              setSelectedValue("");
              onChange(event.target.value);
              setOpen(true);
            }}
          />
          {loading && <i className="place-spinner" aria-hidden="true" />}
        </span>
      </label>
      {open && results.length > 0 && (
        <div className="place-results" id={resultsId} role="listbox">
          {results.map((place) => (
            <button
              type="button"
              role="option"
              aria-selected={selectedValue === place.label}
              key={`${place.label}-${place.lat}`}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setSelectedValue(place.label);
                setResults([]);
                setLoading(false);
                setOpen(false);
                onSelect(place);
              }}
            >
              {place.label}
            </button>
          ))}
          {value.trim().length >= 2 && (
            <button
              type="button"
              className="place-manual-btn"
              onMouseDown={(event) => event.preventDefault()}
              onClick={handleUseManual}
            >
              ✓ Use &ldquo;{value}&rdquo; as entered
            </button>
          )}
        </div>
      )}
      {open && !loading && value.trim().length >= 2 && results.length === 0 && !selectedValue && (
        <div className="place-results place-empty">
          <span>No exact location found</span>
          <button
            type="button"
            className="place-manual-btn"
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleUseManual}
          >
            ✓ Use &ldquo;{value}&rdquo; as custom place
          </button>
        </div>
      )}
    </div>
  );
}

function LiveDirectionsLink({ destination }: { destination: string }) {
  const [loading, setLoading] = useState(false);
  if (!destination) return null;
  return <button type="button" className="event-map-link" onClick={() => { setLoading(true); void getLiveDirectionsUrl(destination).then((url) => window.open(url, "_blank", "noopener,noreferrer")).finally(() => setLoading(false)); }}><MapPin size={13} /> {loading ? "Locating…" : "Directions"} <ExternalLink size={11} /></button>;
}
function dateLabel(value: string, long = false) {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: long ? "long" : "short",
    day: "numeric",
    month: "short",
  }).format(new Date(`${value}T00:00:00`));
}

function cityLabel(value?: string | null) {
  return value?.split(",")[0]?.trim() || "";
}
function timeLabel(value?: string | null) {
  return value
    ? new Intl.DateTimeFormat("en-IN", {
        hour: "numeric",
        minute: "2-digit",
      }).format(new Date(`2026-01-01T${value}:00`))
    : "";
}

type TravelDetails = {
  distanceKm?: number;
  pureRide?: string;
  expectedDuration?: string;
  points: string[];
};

function parseTravelDetails(notes?: string | null): TravelDetails {
  const text = notes?.trim() || "";
  const distance = text.match(/(\d+(?:\.\d+)?)\s*km\b/i)?.[1];
  const pureRide = text.match(/pure ride\s+([^.(]+?)(?=\s*\(|\s*\.|$)/i)?.[1]?.trim();
  const expectedDuration = text.match(/pure ride[^.(]*\(([^)]+)\)/i)?.[1]?.trim();
  const firstStop = text.search(/(?<!\d)\.\s+(?=[A-Z0-9])/);
  const detailText = firstStop >= 0 ? text.slice(firstStop + 1) : "";
  const points = detailText
    .split(/(?<!\d)\.\s+(?=[A-Z0-9])/)
    .map((point) => point.trim().replace(/[.]$/, ""))
    .filter(Boolean);

  return {
    distanceKm: distance ? Number(distance) : undefined,
    pureRide,
    expectedDuration,
    points,
  };
}

function AnimatedDistance({ value, active }: { value: number; active: boolean }) {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    if (!active || !Number.isFinite(value)) {
      setDisplayValue(0);
      return;
    }
    let frame = 0;
    const startedAt = performance.now();
    const duration = 850;
    const animate = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(value * eased);
      if (progress < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [active, value]);

  return <strong>{Math.round(displayValue).toLocaleString("en-IN")} km</strong>;
}

export function TravelInsights({ item, active }: { item: { notes?: string | null; distanceKmMilli?: number | null }; active: boolean }) {
  const parsed = parseTravelDetails(item.notes);
  const distanceKm = item.distanceKmMilli != null
    ? item.distanceKmMilli / 1000
    : parsed.distanceKm;
  const points = parsed.points;
  const columns = [points.slice(0, Math.ceil(points.length / 2)), points.slice(Math.ceil(points.length / 2))];

  if (!distanceKm && !parsed.pureRide && !points.length) {
    return item.notes ? <p>{item.notes}</p> : null;
  }

  return (
    <div className="travel-insights">
      {(distanceKm || parsed.pureRide) && (
        <div className="travel-metrics">
          {distanceKm !== undefined && (
            <div className="travel-metric">
              <span>Distance</span>
              <AnimatedDistance value={distanceKm} active={active} />
            </div>
          )}
          {parsed.pureRide && (
            <div className="travel-metric">
              <span>Expected duration</span>
              <strong>{parsed.pureRide}</strong>
              {parsed.expectedDuration && <small>{parsed.expectedDuration}</small>}
            </div>
          )}
        </div>
      )}
      {points.length > 0 && (
        <div className="travel-points">
          {columns.map((column, columnIndex) => (
            <ul key={columnIndex}>
              {column.map((point) => <li key={point}>{point}</li>)}
            </ul>
          ))}
        </div>
      )}
    </div>
  );
}

export function ItineraryWorkspace({ tripId, tripTimezone }: { tripId: string; tripTimezone: string }) {
  const [activities, setActivities] = useState<Activity[]>(() => readCachedItinerary(tripId)?.activities || []);
  const [days, setDays] = useState<ItineraryDay[]>(() => readCachedItinerary(tripId)?.days || []);
  const [selectedDay, setSelectedDay] = useState(() => currentDayNumber(readCachedItinerary(tripId)?.days || [], tripTimezone));
  const [expanded, setExpanded] = useState<string>();
  const [panel, setPanel] = useState<Panel>(null);
  const [editing, setEditing] = useState<Activity>();
  const [splitTarget, setSplitTarget] = useState<Activity>();
  const [form, setForm] = useState({ ...initialForm });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [ready, setReady] = useState(() => Boolean(readCachedItinerary(tripId)));
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [routeStatus, setRouteStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [online, setOnline] = useState(true);
  const [sideTitle, setSideTitle] = useState("");
  const [sideDuration, setSideDuration] = useState("60");
  const [sidePreference, setSidePreference] = useState("ANYTIME");
  const [sideStep, setSideStep] = useState(1);
  const [sideChoice, setSideChoice] = useState<{
    start: number;
    end: number;
  }>();
  const [addAfter, setAddAfter] = useState(1);
  const [addLocation, setAddLocation] = useState("");
  const [extendStay, setExtendStay] = useState(true);
  const [dayProposal, setDayProposal] = useState<{ id: string; diff: { added: { dayNumber: number; date?: string }; shiftedDays?: number; budgetImpact?: string; locationHint?: string | null } }>();
  const [deleteTarget, setDeleteTarget] = useState<Activity>();
  const [conflictTarget, setConflictTarget] = useState<ItineraryActivity>();
  const [toast, setToast] = useState<{ message: string; undo: () => void }>();
  const [closing, setClosing] = useState(false);
  const [highlightedId, setHighlightedId] = useState<string>();
  const cacheKey = `routivity-itinerary-${tripId}`;
  const etagRef = useRef<string | undefined>(undefined);
  const optimisticMutationRef = useRef(false);
  const day = days.find((item) => item.dayNumber === selectedDay) || days[0];
  const items = useMemo(
    () =>
      activities
        .filter((item) => item.dayNumber === selectedDay)
        .sort(
          (a, b) =>
            (minutes(a.startTime) ?? 9999) - (minutes(b.startTime) ?? 9999) ||
            a.sortOrder - b.sortOrder,
        ),
    [activities, selectedDay],
  );
  const dayLocations = useMemo(() => {
    return days.reduce<Array<{ dayNumber: number; location: string }>>((locations, item) => {
      const location = cityLabel(dayDestination(item, activities, locations.at(-1)?.location));
      return [...locations, { dayNumber: item.dayNumber, location }];
    }, []);
  }, [days, activities]);
  const destination = dayLocations.find((item) => item.dayNumber === selectedDay)?.location || "";
  const windows = useMemo(() => freeWindows(items), [items]);
  const suggestions = useMemo(
    () => suggestSlots(items, Number(sideDuration) || 60, sidePreference),
    [items, sideDuration, sidePreference],
  );
  const stays = useMemo(() => stayBands(days, activities), [days, activities]);
  const affectedStay = stays.find((stay) => addAfter >= stay.checkInDay && addAfter < stay.checkOutDay);
  function showToast(message: string, undo: () => void) { setToast({ message, undo }); window.setTimeout(() => setToast(undefined), 8000); }
  function closePanel() {
    if (!panel || closing) return;
    setClosing(true);
    window.setTimeout(() => { setPanel(null); setClosing(false); setSplitTarget(undefined); }, 220);
  }
  async function load(preserveSelectedDay = false, allowOptimisticMutation = false) {
    try {
      const response = await fetch(`/api/trips/${tripId}/activities`, {
        cache: "no-store",
        headers: etagRef.current ? { "If-None-Match": etagRef.current } : undefined,
      });
      if (optimisticMutationRef.current && !allowOptimisticMutation) return;
      if (response.status === 304) {
        setReady(true);
        return;
      }
      const body = (await response.json()) as {
        activities?: Activity[];
        days?: ItineraryDay[];
        error?: string;
      };
      if (!response.ok)
        throw new Error(body.error || "Couldn't load your itinerary.");
      etagRef.current = response.headers.get("ETag") || etagRef.current;
      setActivities(body.activities || []);
      setDays(body.days || []);
      if (!preserveSelectedDay) {
        setSelectedDay(currentDayNumber(body.days || [], tripTimezone));
      }
      setMessage("Look out for the plan below!");
      setReady(true);
      window.localStorage.setItem(
        cacheKey,
        JSON.stringify({
          activities: body.activities || [],
          days: body.days || [],
        }),
      );
      if ("BroadcastChannel" in window) {
        const channel = new BroadcastChannel(`routivity-itinerary-${tripId}`);
        channel.postMessage({ activities: body.activities || [], days: body.days || [], etag: etagRef.current });
        channel.close();
      }
    } catch (caught) {
      if (allowOptimisticMutation) {
        setMessage(caught instanceof Error ? `Saved changes. ${caught.message}` : "Saved changes. Couldn't refresh the itinerary.");
        setReady(true);
        return;
      }
      const cached = window.localStorage.getItem(cacheKey);
      if (cached) {
        try {
          const value = JSON.parse(cached) as {
            activities: Activity[];
            days: ItineraryDay[];
          };
          setActivities(value.activities);
          setDays(value.days);
          setMessage("Viewing saved itinerary (offline). Reconnect to edit.");
          setReady(true);
          return;
        } catch {}
      }
      setMessage(
        caught instanceof Error
          ? caught.message
          : "Couldn't load your itinerary.",
      );
      setReady(true);
    }
  }
  useEffect(() => {
    void load();
  }, [tripId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") void load(true);
    };
    const timer = window.setInterval(refresh, 20000 + Math.round(Math.random() * 6000));
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [tripId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!("BroadcastChannel" in window)) return;
    const channel = new BroadcastChannel(`routivity-itinerary-${tripId}`);
    channel.onmessage = (event) => {
      if (optimisticMutationRef.current) return;
      const value = event.data as { activities?: Activity[]; days?: ItineraryDay[]; etag?: string };
      if (!value.activities || !value.days) return;
      setActivities(value.activities);
      setDays(value.days);
      if (value.etag) etagRef.current = value.etag;
      setReady(true);
    };
    return () => channel.close();
  }, [tripId]);
  useEffect(() => { const update = () => setOnline(navigator.onLine); update(); window.addEventListener("online", update); window.addEventListener("offline", update); return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); }; }, []);
  useEffect(() => { if (!panel) return; const previous = document.body.style.overflow; document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = previous; }; }, [panel]);
  useEffect(() => {
    if (panel !== "event" || form.type !== "TRAVEL" || !form.origin.trim() || !form.destination.trim()) {
      setRouteStatus("idle");
      return;
    }
    if (form.stopEnabled && !form.stopLocation.trim()) {
      setRouteStatus("idle");
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setRouteStatus("loading");
      const origin = form.originLat ? { lat: Number(form.originLat), lon: Number(form.originLon) } : form.origin;
      const destination = form.destinationLat ? { lat: Number(form.destinationLat), lon: Number(form.destinationLon) } : form.destination;
      const stop = form.stopLat ? { lat: Number(form.stopLat), lon: Number(form.stopLon) } : form.stopLocation;
      const request = form.stopEnabled
        ? Promise.all([calculateRoute(origin, stop, controller.signal), calculateRoute(stop, destination, controller.signal)])
        : calculateRoute(origin, destination, controller.signal).then((route) => [route]);
      request.then((routes) => {
        const distanceKm = routes.reduce((sum, route) => sum + route.distanceKm, 0);
        setForm((old) => ({
          ...old,
          distanceKm: String(distanceKm),
          firstDistanceKm: form.stopEnabled ? String(routes[0]?.distanceKm || "") : "",
          secondDistanceKm: form.stopEnabled ? String(routes[1]?.distanceKm || "") : "",
          durationMinutes: form.stopEnabled ? "" : String(routes[0]?.durationMinutes || ""),
          firstDurationMinutes: form.stopEnabled ? String(routes[0]?.durationMinutes || "") : "",
          secondDurationMinutes: form.stopEnabled ? String(routes[1]?.durationMinutes || "") : "",
        }));
        setRouteStatus("ready");
      }).catch(() => { if (!controller.signal.aborted) setRouteStatus("error"); });
    }, 360);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [panel, form.type, form.origin, form.destination, form.originLat, form.originLon, form.destinationLat, form.destinationLon, form.stopEnabled, form.stopLocation, form.stopLat, form.stopLon]);
  useEffect(() => {
    if (panel !== "event" || form.type !== "TRAVEL" || !form.distanceKm || !form.startTime) return;
    const nextEnd = form.stopEnabled && form.firstDistanceKm && form.secondDistanceKm
      ? travelArrival(
          addMinutesToTime(
            travelArrival(
              form.startTime,
              Number(form.firstDistanceKm),
              Number(form.firstDurationMinutes) || undefined,
            ).time,
            60,
          ),
          Number(form.secondDistanceKm),
          Number(form.secondDurationMinutes) || undefined,
        ).time
      : travelArrival(form.startTime, Number(form.distanceKm), Number(form.durationMinutes) || undefined).time;
    if (form.endTime !== nextEnd) setForm((old) => ({ ...old, endTime: nextEnd }));
  }, [panel, form.type, form.distanceKm, form.startTime, form.endTime, form.stopEnabled, form.firstDistanceKm, form.secondDistanceKm, form.durationMinutes, form.firstDurationMinutes, form.secondDurationMinutes]);
  function openEvent(item?: Activity, start?: number, end?: number) {
    if (!online) return;
    setSplitTarget(undefined);
    if (item) {
      setEditing(item);
      setForm({
        ...initialForm,
        title: item.title,
        type: item.type === "CUSTOM" ? "BREAK" : item.type,
        date: item.date,
        startTime: item.startTime || "",
        endTime: item.endTime || "",
        location: item.location || "",
        locationLat: item.locationLat ? String(item.locationLat) : "",
        locationLon: item.locationLon ? String(item.locationLon) : "",
        origin: item.origin || "",
        destination: item.destination || "",
        notes: item.notes || "",
        commitment: item.commitment || "PLANNED",
        status: item.status || "planned",
        travelMode: item.travelMode || "Bike",
        distanceKm: item.distanceKmMilli
          ? String(item.distanceKmMilli / 1000)
          : "",
        nights: String(item.stayNights || 1),
      });
    } else {
      const from =
        start ??
        windows.at(-1)?.start ??
        (minutes(items.at(-1)?.endTime) || 0) + 15;
      setEditing(undefined);
      setForm({
        ...initialForm,
        date: day?.date || "",
        startTime: hhmm(from),
        endTime: hhmm(end ?? from + 60),
        location: "",
        origin: dayLocations.find((candidate) => candidate.dayNumber === selectedDay - 1)?.location || dayLocations[0]?.location || "",
      });
    }
    setError("");
    setClosing(false);
    setPanel("event");
  }
  function openStop(item: Activity) {
    if (!online || item.type !== "TRAVEL") return;
    setEditing(item);
    setSplitTarget(item);
    setForm({
      ...initialForm,
      type: "TRAVEL",
      date: item.date,
      startTime: item.startTime || "",
      endTime: item.endTime || "",
      origin: item.origin || "",
      destination: item.destination || "",
      notes: item.notes || "",
      commitment: item.commitment || "PLANNED",
      status: item.status || "planned",
      travelMode: item.travelMode || "Bike",
      stopEnabled: true,
    });
    setError("");
    setClosing(false);
    setPanel("event");
  }
  function update(key: string, value: string) {
    setForm((old) => ({ ...old, [key]: value }));
  }
  async function saveEvent() {
    if (!form.date || (form.type === "TRAVEL"
      ? !form.origin.trim() || !form.destination.trim() || (form.stopEnabled && !form.stopLocation.trim())
      : form.type !== "STAY" && !form.title && !form.location)) return;
    if (form.type === "TRAVEL" && form.stopEnabled && !form.startTime) {
      setError("Set a start time to add a stop to this travel.");
      return;
    }
    setBusy(true);
    setError("");
    let routeDistance = form.distanceKm;
    let directDuration = Number(form.durationMinutes) || undefined;
    let firstRoute: RouteResult | undefined;
    let secondRoute: RouteResult | undefined;
    if (form.type === "TRAVEL" && form.stopEnabled) {
      try {
        const origin = form.originLat ? { lat: Number(form.originLat), lon: Number(form.originLon) } : form.origin;
        const stop = form.stopLat ? { lat: Number(form.stopLat), lon: Number(form.stopLon) } : form.stopLocation;
        const destination = form.destinationLat ? { lat: Number(form.destinationLat), lon: Number(form.destinationLon) } : form.destination;
        [firstRoute, secondRoute] = await Promise.all([
          calculateRoute(origin, stop),
          calculateRoute(stop, destination),
        ]);
        routeDistance = String(firstRoute.distanceKm + secondRoute.distanceKm);
        update("distanceKm", routeDistance);
        update("firstDistanceKm", String(firstRoute.distanceKm));
        update("secondDistanceKm", String(secondRoute.distanceKm));
      } catch (caught) {
        setBusy(false);
        setError(caught instanceof Error ? caught.message : "Unable to calculate the route through your stop.");
        return;
      }
    } else if (form.type === "TRAVEL" && !routeDistance) {
      try {
        const route = await calculateRoute(
          form.originLat ? { lat: Number(form.originLat), lon: Number(form.originLon) } : form.origin,
          form.destinationLat ? { lat: Number(form.destinationLat), lon: Number(form.destinationLon) } : form.destination,
        );
        routeDistance = String(route.distanceKm);
        directDuration = route.durationMinutes || undefined;
        update("distanceKm", routeDistance);
        update("durationMinutes", String(route.durationMinutes || ""));
      } catch (caught) {
        setBusy(false);
        setError(caught instanceof Error ? caught.message : "Unable to calculate route");
        return;
      }
    }
    const firstArrival = firstRoute && form.startTime
      ? travelArrival(form.startTime, firstRoute.distanceKm, firstRoute.durationMinutes || undefined)
      : undefined;
    const stopEndTime = firstArrival ? addMinutesToTime(firstArrival.time, 60) : undefined;
    const secondArrival = secondRoute && stopEndTime
      ? travelArrival(stopEndTime, secondRoute.distanceKm, secondRoute.durationMinutes || undefined)
      : undefined;
    const effectiveEndTime = secondArrival?.time || (form.type === "TRAVEL" && form.startTime && routeDistance
      ? travelArrival(form.startTime, Number(routeDistance), directDuration).time
      : form.endTime);
    if (effectiveEndTime !== form.endTime) update("endTime", effectiveEndTime);
    const dayNumber =
      days.find((item) => item.date === form.date)?.dayNumber || selectedDay;
    const clash = conflict(
      activities.filter((item) => item.dayNumber === dayNumber),
      form.startTime,
      effectiveEndTime,
      editing?.id,
    );
    if (clash) {
      setBusy(false);
      setConflictTarget(clash); setPanel("conflict"); setError(""); return;
    }
    let activity = {
      type: (form.type === "BREAK" ? "CUSTOM" : form.type) as
        "TRAVEL" | "STAY" | "EXPLORATION" | "CUSTOM",
      title: form.type === "TRAVEL"
        ? `${form.origin} to ${form.destination}`
        : form.title || form.location || "Custom event",
      date: form.date,
      startTime: form.startTime || undefined,
      endTime: effectiveEndTime || undefined,
      location: form.type === "TRAVEL" ? form.destination || undefined : form.location || form.title || undefined,
      locationLat: form.locationLat ? Number(form.locationLat) : undefined,
      locationLon: form.locationLon ? Number(form.locationLon) : undefined,
      mapsUrl: form.type !== "TRAVEL" && (form.location || form.title)
        ? form.locationLat
          ? undefined
          : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(form.location || form.title)}`
        : undefined,
      origin: form.origin || undefined,
      destination: form.destination || undefined,
      notes: form.notes || undefined,
      commitment: form.commitment as
        "PLANNED" | "OPTIONAL" | "TENTATIVE" | "CONFIRMED",
      travelMode: form.travelMode,
      distanceKmMilli: routeDistance
        ? Math.round(Number(routeDistance) * 1000)
        : undefined,
      stayNights: form.type === "STAY" ? Number(form.nights) || 1 : undefined,
      status: form.status as "planned" | "done" | "skipped",
    };
    const additionalActivities = firstRoute && secondRoute && firstArrival && stopEndTime
      ? [
          {
            ...activity,
            type: "CUSTOM" as const,
            title: `${form.stopLocation} Stoppage`,
            startTime: firstArrival.time,
            endTime: stopEndTime,
            location: form.stopLocation,
            locationLat: form.stopLat ? Number(form.stopLat) : undefined,
            locationLon: form.stopLon ? Number(form.stopLon) : undefined,
            origin: undefined,
            destination: undefined,
            mapsUrl: form.stopLat ? undefined : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(form.stopLocation)}`,
            distanceKmMilli: undefined,
            durationMin: 60,
          },
          {
            ...activity,
            title: `${form.stopLocation} to ${form.destination}`,
            startTime: stopEndTime,
            endTime: secondArrival?.time,
            origin: form.stopLocation,
            destination: form.destination,
            location: form.destination,
            distanceKmMilli: Math.round(secondRoute.distanceKm * 1000),
          },
        ]
      : undefined;
    if (firstRoute && firstArrival) {
      activity = {
        ...activity,
        title: `${form.origin} to ${form.stopLocation}`,
        endTime: firstArrival.time,
        destination: form.stopLocation,
        location: form.stopLocation,
        locationLat: form.stopLat ? Number(form.stopLat) : undefined,
        locationLon: form.stopLon ? Number(form.stopLon) : undefined,
        distanceKmMilli: Math.round(firstRoute.distanceKm * 1000),
      };
    }
    if (splitTarget && !additionalActivities) {
      setBusy(false);
      setError("Unable to calculate both travel legs for this stop.");
      return;
    }
    const previous = editing;
    const optimisticEdit = previous && !splitTarget;
    if (optimisticEdit) {
      const updatedActivity = {
        ...previous,
        ...activity,
        id: previous.id,
        dayNumber,
        sortOrder: previous.sortOrder,
      } satisfies Activity;
      setActivities((current) => current.map((item) => item.id === previous.id ? updatedActivity : item));
      optimisticMutationRef.current = true;
      setSyncing(true);
      closePanel();
    }
    let response: Response;
    let body: { error?: string; id?: string; activity?: { id: string }; activities?: { id: string }[] };
    try {
      response = await fetch(`/api/trips/${tripId}/activities`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          operation: splitTarget ? "split" : editing ? "update" : "create",
          payload: splitTarget
            ? {
                activityId: splitTarget.id,
                idempotencyKey: crypto.randomUUID(),
                activity,
                additionalActivities,
              }
            : editing
            ? {
                activityId: editing.id,
                idempotencyKey: crypto.randomUUID(),
                change: activity,
              }
            : { idempotencyKey: crypto.randomUUID(), activity, additionalActivities },
        }),
      });
      body = (await response.json()) as typeof body;
    } catch (caught) {
      if (optimisticEdit) {
        setActivities((current) => current.map((item) => item.id === previous.id ? previous : item));
        optimisticMutationRef.current = false;
        setSyncing(false);
      }
      setBusy(false);
      setError(caught instanceof Error ? caught.message : "Couldn't save. Your entry is kept.");
      return;
    }
    setBusy(false);
    if (!response.ok) {
      if (optimisticEdit) {
        setActivities((current) => current.map((item) => item.id === previous.id ? previous : item));
        optimisticMutationRef.current = false;
        setSyncing(false);
      }
      setError(body.error || "Couldn't save. Your entry is kept.");
      return;
    }
    const createdIds = body.activities?.map((item) => item.id) || [];
    const undoId = splitTarget?.id || previous?.id || body.id || body.activity?.id || createdIds[0];
    if (undoId) {
      setHighlightedId(undoId);
      window.setTimeout(() => setHighlightedId(undefined), 700);
    }
    if (splitTarget && previous && createdIds.length) {
      showToast("Stop added", () => {
        void (async () => {
          for (const activityId of createdIds) {
            const removed = await fetch(`/api/trips/${tripId}/activities`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ operation: "delete", payload: { activityId, idempotencyKey: crypto.randomUUID() } }),
            });
            if (!removed.ok) throw new Error(((await removed.json()) as { error?: string }).error || "Unable to undo the travel stop.");
          }
          const restored = await fetch(`/api/trips/${tripId}/activities`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ operation: "update", payload: { activityId: previous.id, idempotencyKey: crypto.randomUUID(), change: previous } }),
          });
          if (!restored.ok) throw new Error(((await restored.json()) as { error?: string }).error || "Unable to restore the original travel.");
          await load();
        })().catch((caught: unknown) => setError(caught instanceof Error ? caught.message : "Unable to undo the travel stop."));
      });
    } else if (undoId) showToast(previous ? "Event saved" : additionalActivities ? "Travel with stop added" : "Event added", () => {
      if (!previous && createdIds.length) {
        void Promise.all(createdIds.map((activityId) => fetch(`/api/trips/${tripId}/activities`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ operation: "delete", payload: { activityId, idempotencyKey: crypto.randomUUID() } }),
        }))).then(() => load());
        return;
      }
      void fetch(`/api/trips/${tripId}/activities`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ operation: previous ? "update" : "delete", payload: previous ? { activityId: undoId, idempotencyKey: crypto.randomUUID(), change: previous } : { activityId: undoId, idempotencyKey: crypto.randomUUID() } }) }).then(() => load());
    });
    if (optimisticEdit) {
      etagRef.current = undefined;
      await load(true, true);
      optimisticMutationRef.current = false;
      setSyncing(false);
    } else {
      closePanel();
      await load(true);
    }
  }
  async function itemAction(operation: "duplicate" | "delete", item: Activity) {
    if (!online) return;
    if (operation === "delete" && !window.confirm(`Remove “${item.title}”?`))
      return;
    setBusy(true);
    const response = await fetch(`/api/trips/${tripId}/activities`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        operation,
        payload: { activityId: item.id, idempotencyKey: crypto.randomUUID() },
      }),
    });
    const body = (await response.json()) as { error?: string; id?: string; activityId?: string };
    setBusy(false);
    if (!response.ok) {
      if (operation === "delete" && body.error?.startsWith("EXPENSE_LINKED")) { setDeleteTarget(item); setPanel("delete"); }
      else setError(body.error || "Unable to update event.");
    }
    else {
      setExpanded(undefined);
      const changedId = body.id || body.activityId || item.id;
      if (operation === "duplicate") showToast("Event duplicated", () => { void fetch(`/api/trips/${tripId}/activities`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ operation: "delete", payload: { activityId: changedId, idempotencyKey: crypto.randomUUID() } }) }).then(() => load()); });
      if (operation === "delete") showToast("Event deleted", () => { void fetch(`/api/trips/${tripId}/activities`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ operation: "restore", payload: { activityId: item.id, idempotencyKey: crypto.randomUUID() } }) }).then(() => load()); });
      await load(true);
    }
  }
  function chooseConflict(option: "shorten" | "shift" | "another") {
    if (!conflictTarget) return;
    const start = minutes(form.startTime) ?? 360; const end = minutes(form.endTime) ?? start + 60; const conflictStart = minutes(conflictTarget.startTime) ?? end; const conflictEnd = minutes(conflictTarget.endTime) ?? conflictStart + 60;
    if (option === "shorten" && conflictStart - start >= 30) setForm((old) => ({ ...old, endTime: hhmm(conflictStart - 15) }));
    if (option === "shift") { const nextStart = conflictEnd + 15; setForm((old) => ({ ...old, startTime: hhmm(nextStart), endTime: hhmm(nextStart + (end - start)) })); }
    if (option === "another") { const next = days.find((item) => item.date > form.date); if (next) setForm((old) => ({ ...old, date: next.date })); }
    setConflictTarget(undefined); setPanel("event");
  }
  async function resolveDelete(mode: "unlink" | "reassign", targetActivityId?: string) {
    if (!online) return;
    if (!deleteTarget || (mode === "reassign" && !targetActivityId)) return;
    setBusy(true);
    const response = await fetch(`/api/trips/${tripId}/activities`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ operation: "delete", payload: { activityId: deleteTarget.id, idempotencyKey: crypto.randomUUID(), resolution: { mode, targetActivityId } } }) });
    const body = (await response.json()) as { error?: string }; setBusy(false);
    if (!response.ok) { setError(body.error || "Unable to remove event."); return; }
    setDeleteTarget(undefined); setPanel(null); await load(true);
  }
  async function addDay() {
    if (!online) return;
    setBusy(true);
    if (dayProposal) {
      const apply = await fetch(`/api/trips/${tripId}/schedule`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ operation: "apply", proposalId: dayProposal.id }) });
      setBusy(false);
      if (!apply.ok) { setError(((await apply.json()) as { error?: string }).error || "Unable to add the day."); return; }
      const newDay = dayProposal.diff.added.dayNumber;
      if (extendStay && affectedStay) { await fetch(`/api/trips/${tripId}/activities`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ operation: "update", payload: { activityId: affectedStay.activityId, idempotencyKey: crypto.randomUUID(), change: { stayNights: affectedStay.nights + 1 } } }) }); }
      const appliedProposalId = dayProposal.id; showToast("Day added", () => { void fetch(`/api/trips/${tripId}/schedule`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ operation: "undo", proposalId: appliedProposalId }) }).then(() => load()); }); setDayProposal(undefined); setPanel(null); await load(); setSelectedDay(newDay); return;
    }
    const response = await fetch(`/api/trips/${tripId}/schedule`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        operation: "propose-add-day",
        afterDayNumber: addAfter,
        locationHint: addLocation,
      }),
    });
    const body = (await response.json()) as {
      proposal?: { id: string; diff: { added: { dayNumber: number; date?: string }; shiftedDays?: number; budgetImpact?: string; locationHint?: string | null } };
      error?: string;
    };
    if (!response.ok || !body.proposal) {
      setError(body.error || "Unable to prepare a day.");
      setBusy(false);
      return;
    }
    setBusy(false);
    setDayProposal(body.proposal);
  }
  if (!ready) return <LoadingScreen inline label="Loading your itinerary" />;
  const travelArrivalInfo = form.type === "TRAVEL" && form.distanceKm && form.startTime
    ? travelArrival(form.startTime, Number(form.distanceKm), Number(form.durationMinutes) || undefined)
    : null;
  return (
    <section className="new-itinerary rise-in">
      {syncing && <div className="itinerary-sync-bar" role="status" aria-live="polite"><span>Saving itinerary changes</span></div>}
      <div className="itinerary-top">
        <div>
          <h1>Your journey</h1>
          <p>{message}</p>
        </div>
        
      </div>
      <LiveLocationConsent compact />
      
      {!online && <div className="itinerary-error">Viewing saved itinerary. Reconnect to edit.</div>}
      <div className="day-rail" role="tablist">
        {days.map((item) => {
          const count = activities.filter(
            (activity) => activity.dayNumber === item.dayNumber,
          ).length;
          const place = dayLocations.find((location) => location.dayNumber === item.dayNumber)?.location || "";
          return (
            <button
              key={item.id}
              role="tab"
              aria-selected={selectedDay === item.dayNumber}
              className={`day-chip ${selectedDay === item.dayNumber ? "selected" : ""} ${count ? "" : "empty"}`}
              onClick={() => setSelectedDay(item.dayNumber)}
            >
              <small>{dateLabel(item.date)}</small>
              <b>{place || "Free day"}</b>
              
            </button>
          );
        })}
        <button
          className="day-chip add-day-chip"
          onClick={() => {
            setAddAfter(selectedDay);
            setAddLocation(destination);
            setPanel("day");
          }}
        >
          <CalendarPlus size={12} />
          <b>Add day</b>
        </button>
      </div>
      {day && (
        <>
          <div className="day-header">
            <div>
              <span className="section-label">
                {dateLabel(day.date, true)}
              </span>
              <h2>{destination || "Unplanned day"}</h2>
            </div>
            <button className="add-pill" onClick={() => setPanel("menu")}>
              <Plus size={12} /> Add
            </button>
          </div>
          <div className="timeline">
            <div className="timeline-rail" />
            {!items.length && (
              <div className="empty-day">
                <Sparkles size={22} />
                <h3>Nothing planned for {dateLabel(day.date, true)}</h3>
                <p>Add an event or travel, or build a complete day.</p>
                <button
                  className="small-button primary-small"
                  onClick={() => openEvent()}
                >
                  <Plus size={14} /> Add event
                </button>
              </div>
            )}
            {items.map((item) => (
              <article
                className={`timeline-event ${item.type.toLowerCase()} ${expanded === item.id ? "expanded" : ""} ${highlightedId === item.id ? "just-added" : ""}`}
                key={item.id}
              >
                <button
                  className="event-card"
                  aria-expanded={expanded === item.id}
                  onClick={() =>
                    setExpanded(expanded === item.id ? undefined : item.id)
                  }
                >
                  <span className="event-time">
                    {timeLabel(item.startTime) || "Anytime"}
                    {item.endTime && ` – ${timeLabel(item.endTime)}`}
                  </span>
                  <span className="event-main">
                    <b>{item.title}{item.status === "done" && <CheckCircle2 className="activity-complete-check" size={15} aria-label="Completed" />}</b>
                    <small>
                      {item.origin && item.destination
                        ? `${item.origin} → ${item.destination}`
                        : item.location ||
                          (item.type === "STAY" ? "Overnight stay" : "")}
                    </small>
                  </span>
                  <span
                    className={`commitment ${item.status === "done" ? "done" : String(item.commitment || "PLANNED").toLowerCase()}`}
                  >
                    {item.status === "done" ? "done" : String(item.commitment || "PLANNED").toLowerCase()}
                  </span>
                </button>
                <div className={`event-details ${expanded === item.id ? "open" : ""}`} aria-hidden={expanded !== item.id}>
                    {item.type === "TRAVEL" ? (
                      <TravelInsights item={item} active={expanded === item.id} />
                    ) : item.notes ? <p>{item.notes}</p> : null}
                    {item.viaPoints && <small>Via {item.viaPoints}</small>}
                    {item.distanceKmMilli && (
                      <small>
                        {item.distanceKmMilli / 1000} km ·{" "}
                        {item.travelMode || "Travel"}
                      </small>
                    )}
                    {(item.destination || item.mapsUrl) && <LiveDirectionsLink destination={item.destination || item.location || ""} />}
                    <div className="event-actions">
                      <button onClick={() => openEvent(item)}>
                        <Pencil size={13} /> Edit
                      </button>
                      {item.type === "TRAVEL" && (
                        <button onClick={() => openStop(item)} disabled={busy || !online}>
                          <MapPin size={13} /> Add stop
                        </button>
                      )}
                      <button
                        onClick={() => void itemAction("duplicate", item)}
                      >
                        <Copy size={13} /> Duplicate
                      </button>
                      <button
                        onClick={() => void itemAction("delete", item)}
                        disabled={busy}
                      >
                        <Trash2 size={13} /> Delete
                      </button>
                    </div>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
      {error && <div className="itinerary-error">{error}</div>}
      {toast && <div className="undo-toast" role="status"><span>{toast.message}</span><button onClick={() => { toast.undo(); setToast(undefined); }}>Undo</button></div>}
      {panel && typeof document !== "undefined" && createPortal((
        <div
          className={`itinerary-overlay ${closing ? "closing" : ""}`}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closePanel();
          }}
        >
          <div className={`itinerary-sheet itinerary-modal ${closing ? "closing" : ""}`} role="dialog" aria-modal="true">
            <header className="itinerary-modal-header"><h2>{panel === "menu" ? "Add" : splitTarget ? "Add stop" : editing ? `Edit ${form.type === "TRAVEL" ? "Travel" : form.type === "STAY" ? "Stay" : "Event"}` : `Add ${form.type === "TRAVEL" ? "Travel" : form.type === "STAY" ? "Stay" : "Event"}`}</h2><button className="sheet-close" onClick={closePanel} aria-label="Close"><X size={18} /></button></header>
            {panel === "menu" && (
              <>
                
                <div className="add-options">
                  {[
                    ["Event", "A sight, activity or break", () => openEvent()],
                    [
                      "Travel",
                      "Ride or transfer",
                      () => {
                        setForm({
                          ...initialForm,
                          type: "TRAVEL",
                          date: day?.date || "",
                          startTime: "",
                          endTime: "",
                        });
                        setPanel("event");
                      },
                    ],
                    [
                      "Stay",
                      "Hotel, homestay or camp",
                      () => {
                        setForm({
                          ...initialForm,
                          type: "STAY",
                          date: day?.date || "",
                        });
                        setPanel("event");
                      },
                    ],
                    [
                      "Side visit",
                      "We’ll find a time",
                      () => {
                        setSideStep(1);
                        setPanel("side");
                      },
                    ],
                    [
                      "Complete day",
                      "Insert a whole new day",
                      () => setPanel("day"),
                    ] as const,
                  ].map((option) => {
                    const label = String(option[0]);
                    const action = option[2] as () => void;
                    if (label === "Side visit" || label === "Complete day") return null;
                    return (
                    <button className={`add-option-${label.toLowerCase()}`} key={label} onClick={action}>
                      <b>{label}</b>
                    </button>
                    );
                  })}
                </div>
              </>
            )}
            {panel === "event" && (
              <div className="event-form activity-event-form">
                {form.type === "STAY" && <input
                  autoFocus
                  placeholder="Hotel name (optional)"
                  value={form.title}
                  onChange={(e) => update("title", e.target.value)}
                />}
                {/* The active itinerary day is supplied by the workspace context. */}
                {false && <label>
                  Day
                  <select value={form.date} onChange={(e) => update("date", e.target.value)}>
                    {days.map((item) => (
                      <option key={item.id} value={item.date}>
                        Day {item.dayNumber} · {dateLabel(item.date)}
                      </option>
                    ))}
                  </select>
                </label>}
                {form.type !== "STAY" && form.type !== "TRAVEL" && <div className="form-grid">
                  <label>
                    Start
                    <input
                      type="time"
                      value={form.startTime}
                      onChange={(e) => update("startTime", e.target.value)}
                    />
                  </label>
                  {form.type !== "TRAVEL" && <label>
                    End
                    <input
                      type="time"
                      value={form.endTime}
                      onChange={(e) => update("endTime", e.target.value)}
                    />
                  </label>}
                </div>}
                <p className="fit-note">
                  {conflict(
                    activities.filter((item) => item.date === form.date),
                    form.startTime,
                    form.endTime,
                    editing?.id,
                  )
                    ? "Overlaps another event · adjust the time"
                    : ""}
                </p>
                {form.type === "TRAVEL" && (
                  <>
                  <div className="form-grid travel-places">
                    <PlaceInput label="Origin" value={form.origin} onChange={(value) => setForm((old) => ({ ...old, origin: value, originLat: "", originLon: "", distanceKm: "", firstDistanceKm: "", secondDistanceKm: "" }))} onSelect={(place) => setForm((old) => ({ ...old, origin: place.label, originLat: String(place.lat), originLon: String(place.lon), distanceKm: "", firstDistanceKm: "", secondDistanceKm: "" }))} />
                    <PlaceInput label="Destination" value={form.destination} onChange={(value) => setForm((old) => ({ ...old, destination: value, destinationLat: "", destinationLon: "", distanceKm: "", firstDistanceKm: "", secondDistanceKm: "" }))} onSelect={(place) => setForm((old) => ({ ...old, destination: place.label, destinationLat: String(place.lat), destinationLon: String(place.lon), distanceKm: "", firstDistanceKm: "", secondDistanceKm: "" }))} />
                  </div>
                  {!splitTarget && <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={form.stopEnabled}
                      onChange={(event) => setForm((old) => ({
                        ...old,
                        stopEnabled: event.target.checked,
                        stopLocation: event.target.checked ? old.stopLocation : "",
                        stopLat: event.target.checked ? old.stopLat : "",
                        stopLon: event.target.checked ? old.stopLon : "",
                        distanceKm: "",
                        firstDistanceKm: "",
                        secondDistanceKm: "",
                      }))}
                    />
                    Add a stop
                  </label>}
                  {form.stopEnabled && (
                    <PlaceInput
                      label="Stop location"
                      value={form.stopLocation}
                      onChange={(value) => setForm((old) => ({
                        ...old,
                        stopLocation: value,
                        stopLat: "",
                        stopLon: "",
                        distanceKm: "",
                        firstDistanceKm: "",
                        secondDistanceKm: "",
                      }))}
                      onSelect={(place) => setForm((old) => ({
                        ...old,
                        stopLocation: place.label,
                        stopLat: String(place.lat),
                        stopLon: String(place.lon),
                        distanceKm: "",
                        firstDistanceKm: "",
                        secondDistanceKm: "",
                      }))}
                    />
                  )}
                  <div className="form-grid travel-times"><label>Start time<input type="time" value={form.startTime} onChange={(e) => update("startTime", e.target.value)} /></label><label>End time<input type="time" value={form.endTime} readOnly aria-readonly="true" />{travelArrivalInfo?.dayOffset ? <small className="travel-day-note">Day {selectedDay + travelArrivalInfo.dayOffset}</small> : null}</label></div>
                  </>
                )}
                {form.type === "TRAVEL" && <div className={`travel-route-status ${routeStatus}`}><span>{routeStatus === "loading" ? "Calculating route" : routeStatus === "error" ? "Route unavailable" : "Route distance"}</span><b>{form.distanceKm ? `${Number(form.distanceKm).toFixed(1)} km` : routeStatus === "loading" ? "…" : "—"}</b></div>}
                {form.type !== "TRAVEL" && form.type !== "STAY" && (
                  <PlaceInput
                    label="Place / Event"
                    context={destination}
                    value={form.location || form.title}
                    onChange={(val) =>
                      setForm((old) => ({
                        ...old,
                        title: val,
                        location: val,
                        locationLat: "",
                        locationLon: "",
                      }))
                    }
                    onSelect={(place) =>
                      setForm((old) => ({
                        ...old,
                        title: place.label.split(",")[0]?.trim() || place.label,
                        location: place.label,
                        locationLat: String(place.lat),
                        locationLon: String(place.lon),
                      }))
                    }
                  />
                )}
                {false && <label>
                  Commitment
                  <select
                    value={form.commitment}
                    onChange={(e) => update("commitment", e.target.value)}
                  >
                    <option>PLANNED</option>
                    <option>OPTIONAL</option>
                    <option>TENTATIVE</option>
                    <option>CONFIRMED</option>
                  </select>
                </label>}
                <label>
                  Note
                  <textarea
                    value={form.notes}
                    onChange={(e) => update("notes", e.target.value)}
                    placeholder="Add a note (optional)"
                  />
                </label>
                {error && <p className="form-error">{error}</p>}
                {dayProposal && <p className="fit-note">Review the proposed before/after change, then apply it.</p>}
                <button
                  className="primary-action"
                  disabled={busy || (form.type === "TRAVEL"
                    ? !form.origin.trim() || !form.destination.trim() || (form.stopEnabled && !form.stopLocation.trim())
                    : form.type !== "STAY" && !form.title && !form.location)}
                  onClick={() => void saveEvent()}
                >
                  {busy
                    ? "Saving…"
                    : splitTarget
                      ? "Add stop"
                    : editing
                      ? "Save changes"
                      : `Add to Day ${selectedDay}`}
                </button>
              </div>
            )}
            {panel === "side" && (
              <div className="event-form">
                <span className="section-label">
                  SIDE VISIT · STEP {sideStep} OF 3
                </span>
                <h2>
                  {sideStep === 1
                    ? "What would you like to visit?"
                    : sideStep === 2
                      ? "When could it fit?"
                      : "Review suggested visit"}
                </h2>
                {sideStep === 1 && (
                  <>
                    <input
                      autoFocus
                      placeholder="Place or heritage site"
                      value={sideTitle}
                      onChange={(e) => setSideTitle(e.target.value)}
                    />
                    <label>
                      How long
                      <select
                        value={sideDuration}
                        onChange={(e) => setSideDuration(e.target.value)}
                      >
                        <option value="30">30 minutes</option>
                        <option value="60">1 hour</option>
                        <option value="90">1.5 hours</option>
                        <option value="120">2 hours</option>
                      </select>
                    </label>
                    <label>
                      Preferred time
                      <select
                        value={sidePreference}
                        onChange={(e) => setSidePreference(e.target.value)}
                      >
                        <option>ANYTIME</option>
                        <option>MORNING</option>
                        <option>AFTERNOON</option>
                        <option>EVENING</option>
                      </select>
                    </label>
                    <button
                      className="primary-action"
                      disabled={!sideTitle}
                      onClick={() => setSideStep(2)}
                    >
                      Find a time
                    </button>
                  </>
                )}
                {sideStep === 2 && (
                  <div className="suggestions">
                    {suggestions.length ? (
                      suggestions.map((suggestion) => (
                        <button
                          key={suggestion.start}
                          onClick={() => {
                            setSideChoice(suggestion);
                            setSideStep(3);
                          }}
                        >
                          <b>
                            {timeLabel(hhmm(suggestion.start))}–
                            {timeLabel(hhmm(suggestion.end))} · Fits as is
                          </b>
                          <small>{suggestion.reasons[0]}</small>
                        </button>
                      ))
                    ) : (
                      <p>
                        No room today for {formatDuration(Number(sideDuration))}
                        . Try a shorter visit or another day.
                      </p>
                    )}
                    <button
                      className="text-button"
                      onClick={() => setSideStep(1)}
                    >
                      Back
                    </button>
                  </div>
                )}
                {sideStep === 3 && sideChoice && (
                  <>
                    <div className="chosen-preview">
                      <Check size={15} /> {sideTitle} ·{" "}
                      {timeLabel(hhmm(sideChoice.start))}–
                      {timeLabel(hhmm(sideChoice.end))}
                    </div>
                    <p>Fits without moving anything.</p>
                    <button
                      className="primary-action"
                      onClick={() => {
                        setForm({
                          ...initialForm,
                          title: sideTitle,
                          date: day?.date || "",
                          startTime: hhmm(sideChoice.start),
                          endTime: hhmm(sideChoice.end),
                          location: destination,
                        });
                        setPanel("event");
                      }}
                    >
                      Add visit
                    </button>
                    <button
                      className="text-button"
                      onClick={() => setSideStep(2)}
                    >
                      Back
                    </button>
                  </>
                )}
              </div>
            )}
            {panel === "conflict" && conflictTarget && (
              <div className="event-form">
                <span className="section-label">SCHEDULE CONFLICT</span>
                <h2>This overlaps {conflictTarget.title}</h2>
                <p>{timeLabel(conflictTarget.startTime)}–{timeLabel(conflictTarget.endTime)} · Nothing has changed yet.</p>
                <div className="conflict-diff"><b>+ Added</b><span>{form.title} · {form.startTime}–{form.endTime}</span><b>! Existing</b><span>{conflictTarget.title} · {conflictTarget.startTime}–{conflictTarget.endTime}</span></div>
                {((minutes(conflictTarget.startTime) || 0) - (minutes(form.startTime) || 0) >= 30) && <button className="primary-action" onClick={() => chooseConflict("shorten")}>Shorten new event <small>Recommended</small></button>}
                <button className="primary-action" onClick={() => chooseConflict("shift")}>Start it later</button>
                {days.some((item) => item.date > form.date) && <button className="primary-action" onClick={() => chooseConflict("another")}>Put it on another day</button>}
                <button className="text-button" onClick={() => { setConflictTarget(undefined); setPanel("event"); }}>Pick a different time</button>
              </div>
            )}
            {panel === "delete" && deleteTarget && (
              <div className="event-form">
                <span className="section-label">LINKED EXPENSES</span>
                <h2>Remove “{deleteTarget.title}”?</h2>
                <p>This event has expenses linked to it. Choose what happens to those links.</p>
                <button className="primary-action" disabled={busy} onClick={() => void resolveDelete("unlink")}>Keep expenses unlinked</button>
                <label>Reassign to another event<select defaultValue="" onChange={(event) => { if (event.target.value) void resolveDelete("reassign", event.target.value); }}><option value="" disabled>Choose an event</option>{activities.filter((item) => item.id !== deleteTarget.id && !item.title.includes("(archived)")).map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
                <button className="text-button" onClick={() => { setDeleteTarget(undefined); setPanel(null); }}>Cancel</button>
              </div>
            )}
            {panel === "day" && (
              <div className="event-form">
                <span className="section-label">RESTRUCTURE THE TRIP</span>
                <h2>Insert a complete day</h2>
                <label>
                  Insert after
                  <select
                    value={addAfter}
                    onChange={(e) => setAddAfter(Number(e.target.value))}
                  >
                    {days.map((item) => (
                      <option key={item.id} value={item.dayNumber}>
                        Day {item.dayNumber} · {dateLabel(item.date)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Destination
                  <input
                    value={addLocation}
                    onChange={(e) => setAddLocation(e.target.value)}
                    placeholder="Same place or new halt"
                  />
                </label>
                <p className="fit-note">
                  {dayProposal ? `Day ${dayProposal.diff.added.dayNumber} will be added${dayProposal.diff.added.date ? ` on ${dateLabel(dayProposal.diff.added.date)}` : ""}. ${dayProposal.diff.shiftedDays || 0} later days shift; existing expenses stay unchanged.` : "Later days shift by one day. Existing expenses stay unchanged."}
                </p>
                {affectedStay && <label className="stay-choice"><input type="checkbox" checked={extendStay} onChange={(event) => setExtendStay(event.target.checked)} /> Extend {affectedStay.title} by one night</label>}
                {dayProposal && <div className="chosen-preview"><Check size={15} /> Review complete. Nothing has changed yet.</div>}
                {error && <p className="form-error">{error}</p>}
                <button
                  className="primary-action"
                  disabled={busy}
                  onClick={() => void addDay()}
                >
                  {busy ? "Preparing…" : "Add day"}
                </button>
              </div>
            )}
          </div>
        </div>
      ), document.body)}
    </section>
  );
}
