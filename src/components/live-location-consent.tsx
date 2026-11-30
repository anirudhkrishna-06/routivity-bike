"use client";
/* eslint-disable react-hooks/set-state-in-effect */

import { MapPin } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

type State = "checking" | "scheduled" | "unknown" | "granted" | "denied" | "unavailable";

export function LiveLocationConsent({ compact = false, tripId, tripStartDate, tripTimezone }: { compact?: boolean; tripId?: string; tripStartDate?: string; tripTimezone?: string }) {
  const [state, setState] = useState<State>("checking");
  const [busy, setBusy] = useState(false);
  const requestInFlight = useRef(false);
  const locationPermissionGranted = useRef(false);

  const tripHasStarted = useCallback(() => {
    if (!tripStartDate || !tripTimezone) return true;
    return new Intl.DateTimeFormat("en-CA", { timeZone: tripTimezone }).format(new Date()) >= tripStartDate;
  }, [tripStartDate, tripTimezone]);

  const stamp = useCallback(() => {
    if (!tripId || !navigator.geolocation || requestInFlight.current || !tripHasStarted()) {
      if (tripId && !tripHasStarted()) setState("scheduled");
      return;
    }
    requestInFlight.current = true;
    setBusy(true);
    navigator.geolocation.getCurrentPosition((position) => {
      locationPermissionGranted.current = true;
      setState("granted");
      if (position.coords.accuracy > 1000) {
        requestInFlight.current = false;
        setBusy(false);
        return;
      }
      void fetch(`/api/trips/${tripId}/location`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ latitude: position.coords.latitude, longitude: position.coords.longitude, accuracyMeters: position.coords.accuracy }) })
        .then((response) => {
          if (!response.ok) throw new Error("Unable to save location");
          locationPermissionGranted.current = true;
          setState("granted");
        })
        .catch(() => setState("unknown"))
        .finally(() => {
          requestInFlight.current = false;
          setBusy(false);
        });
    }, (error) => {
      locationPermissionGranted.current = error.code !== 1;
      setState(error.code === 1 ? "denied" : "unknown");
      requestInFlight.current = false;
      setBusy(false);
    }, { enableHighAccuracy: false, maximumAge: 15000, timeout: 10000 });
  }, [tripHasStarted, tripId]);

  useEffect(() => {
    if (tripId && !tripHasStarted()) {
      setState("scheduled");
      return () => undefined;
    }
    if (!navigator.geolocation) {
      setState("unavailable");
      return () => undefined;
    }
    let active = true;
    let permission: PermissionStatus | undefined;
    if (navigator.permissions?.query) {
      void navigator.permissions.query({ name: "geolocation" }).then((status) => {
        if (!active) return;
        permission = status;
        locationPermissionGranted.current = status.state === "granted";
        setState(status.state === "granted" ? "granted" : status.state === "denied" ? "denied" : "unknown");
        if (status.state === "granted" && tripId) stamp();
        status.onchange = () => {
          if (!active) return;
          locationPermissionGranted.current = status.state === "granted";
          const next = status.state === "granted" ? "granted" : status.state === "denied" ? "denied" : "unknown";
          setState(next);
          if (next === "granted" && tripId) stamp();
        };
      }).catch(() => { if (active) setState("unknown"); });
    } else {
      locationPermissionGranted.current = false;
      setState("unknown");
    }
    return () => {
      active = false;
      if (permission) permission.onchange = null;
    };
  }, [stamp, tripHasStarted, tripId]);

  useEffect(() => {
    if (!tripId || !tripHasStarted()) return;
    const updateLocation = () => {
      if (document.visibilityState === "visible" && locationPermissionGranted.current) stamp();
    };
    const timer = window.setInterval(updateLocation, 30000);
    const onVisible = () => updateLocation();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [stamp, tripHasStarted, tripId]);

  function request() {
    if (!navigator.geolocation) return;
    if (tripId && !tripHasStarted()) {
      setState("scheduled");
      return;
    }
    if (tripId) { stamp(); return; }
    setBusy(true); navigator.geolocation.getCurrentPosition(() => { locationPermissionGranted.current = true; setState("granted"); setBusy(false); }, (error) => { locationPermissionGranted.current = error.code !== 1; setState(error.code === 1 ? "denied" : "unknown"); setBusy(false); }, { enableHighAccuracy: false, maximumAge: 15000, timeout: 10000 });
  }

  if (state === "checking" || state === "granted") return null;
  if (state === "scheduled") {
    const startLabel = tripStartDate && tripTimezone
      ? new Intl.DateTimeFormat("en-IN", { timeZone: tripTimezone, day: "numeric", month: "short" }).format(new Date(`${tripStartDate}T12:00:00Z`))
      : "the trip start";
    return <div className={`live-location-status ${compact ? "compact" : ""}`}><MapPin size={13} /> Live location starts on {startLabel}</div>;
  }
  if (state === "unavailable") return <div className={`live-location-status ${compact ? "compact" : ""}`}><MapPin size={13} /> Live location is not available in this browser</div>;
  return <div className={`live-location-consent ${compact ? "compact" : ""}`}><span><MapPin size={13} /><span><b>{tripId ? "Share your latest location" : "Use your live location"}</b><small>{tripId ? "Every 30 seconds while open. Permission required; background updates may pause." : "Only used to start directions from where you are."}</small></span></span><button type="button" onClick={request} disabled={busy}>{busy ? "Checking…" : state === "denied" ? "Try again" : "Allow"}</button></div>;
}
