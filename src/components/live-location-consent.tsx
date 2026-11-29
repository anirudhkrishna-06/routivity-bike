"use client";
/* eslint-disable react-hooks/set-state-in-effect */

import { MapPin } from "lucide-react";
import { useEffect, useState } from "react";

type State = "checking" | "scheduled" | "unknown" | "granted" | "denied" | "unavailable";

export function LiveLocationConsent({ compact = false, tripId, tripStartDate, tripTimezone }: { compact?: boolean; tripId?: string; tripStartDate?: string; tripTimezone?: string }) {
  const [state, setState] = useState<State>("checking");
  const [busy, setBusy] = useState(false);

  function tripHasStarted() {
    if (!tripStartDate || !tripTimezone) return true;
    return new Intl.DateTimeFormat("en-CA", { timeZone: tripTimezone }).format(new Date()) >= tripStartDate;
  }

  function distance(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
    const radians = Math.PI / 180;
    const x = (b.longitude - a.longitude) * radians * Math.cos(((a.latitude + b.latitude) / 2) * radians);
    const y = (b.latitude - a.latitude) * radians;
    return Math.sqrt(x * x + y * y) * 6371000;
  }

  function stamp() {
    if (!tripId || !navigator.geolocation || busy || !tripHasStarted()) {
      if (tripId && !tripHasStarted()) setState("scheduled");
      return;
    }
    const key = `routivity-location-${tripId}`;
    const sessionKey = `routivity-location-login-${tripId}`;
    try {
      if (sessionStorage.getItem(sessionKey) === "1") {
        setState("granted");
        return;
      }
    } catch {}
    let previous: { latitude: number; longitude: number; recordedAt: number } | undefined;
    try { previous = JSON.parse(localStorage.getItem(key) || "null") as typeof previous; } catch {}
    if (previous && Date.now() - previous.recordedAt < 10 * 60 * 1000) {
      try { sessionStorage.setItem(sessionKey, "1"); } catch {}
      setState("granted");
      return;
    }
    setBusy(true);
    navigator.geolocation.getCurrentPosition((position) => {
      const current = { latitude: position.coords.latitude, longitude: position.coords.longitude };
      if (position.coords.accuracy > 1000) { setBusy(false); return; }
      if (previous && distance(previous, current) < 100) {
        try { sessionStorage.setItem(sessionKey, "1"); } catch {}
        setState("granted");
        setBusy(false);
        return;
      }
      void fetch(`/api/trips/${tripId}/location`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ latitude: current.latitude, longitude: current.longitude, accuracyMeters: position.coords.accuracy }) }).then((response) => { if (!response.ok) throw new Error("Unable to save location"); localStorage.setItem(key, JSON.stringify({ ...current, recordedAt: Date.now() })); try { sessionStorage.setItem(sessionKey, "1"); } catch {} setState("granted"); }).catch(() => setState("unknown")).finally(() => setBusy(false));
    }, () => { setState("denied"); setBusy(false); }, { enableHighAccuracy: false, maximumAge: 120000, timeout: 8000 });
  }

  useEffect(() => {
    if (tripId && !tripHasStarted()) {
      setState("scheduled");
      return;
    }
    if (!navigator.geolocation) {
      setState("unavailable");
      return;
    }
    try {
      if (sessionStorage.getItem(`routivity-location-login-${tripId}`) === "1") setState("granted");
    } catch {}
    if (navigator.permissions?.query) {
      void navigator.permissions.query({ name: "geolocation" }).then((permission) => {
        setState(permission.state === "granted" ? "granted" : permission.state === "denied" ? "denied" : "unknown");
        if (permission.state === "granted" && tripId) stamp();
        permission.onchange = () => {
          const next = permission.state === "granted" ? "granted" : permission.state === "denied" ? "denied" : "unknown";
          setState(next);
          if (next === "granted" && tripId) stamp();
        };
      }).catch(() => undefined);
    } else {
      try { setState(sessionStorage.getItem(`routivity-location-login-${tripId}`) === "1" ? "granted" : "unknown"); } catch { setState("unknown"); }
    }
    }, [tripId, tripStartDate, tripTimezone]);

  useEffect(() => {
    if (!tripId || !tripHasStarted()) return;
    const onVisible = () => { if (document.visibilityState === "visible") stamp(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [tripId, tripStartDate, tripTimezone]);

  function request() {
    if (!navigator.geolocation) return;
    if (tripId && !tripHasStarted()) {
      setState("scheduled");
      return;
    }
    if (tripId) { stamp(); return; }
    setBusy(true); navigator.geolocation.getCurrentPosition(() => { setState("granted"); setBusy(false); }, () => { setState("denied"); setBusy(false); }, { enableHighAccuracy: false, maximumAge: 120000, timeout: 8000 });
  }

  if (state === "checking" || state === "granted") return null;
  if (state === "scheduled") {
    const startLabel = tripStartDate && tripTimezone
      ? new Intl.DateTimeFormat("en-IN", { timeZone: tripTimezone, day: "numeric", month: "short" }).format(new Date(`${tripStartDate}T12:00:00Z`))
      : "the trip start";
    return <div className={`live-location-status ${compact ? "compact" : ""}`}><MapPin size={13} /> Live location starts on {startLabel}</div>;
  }
  if (state === "unavailable") return <div className={`live-location-status ${compact ? "compact" : ""}`}><MapPin size={13} /> Live location is not available in this browser</div>;
  return <div className={`live-location-consent ${compact ? "compact" : ""}`}><span><MapPin size={13} /><span><b>{tripId ? "Share your latest location" : "Use your live location"}</b><small>{tripId ? "Only stamped while you actively use Routivity; no background tracking." : "Only used to start directions from where you are."}</small></span></span><button type="button" onClick={request} disabled={busy}>{busy ? "Checking…" : state === "denied" ? "Try again" : "Allow"}</button></div>;
}
