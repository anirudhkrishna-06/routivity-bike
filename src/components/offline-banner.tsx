"use client";
import { useOffline } from "next/offline";
import { useEffect, useState } from "react";
import { pendingMutationCount } from "@/lib/local-queue";

export function OfflineBanner() {
  const offline = useOffline();
  const [pending, setPending] = useState(0);

  useEffect(() => {
    const refresh = () => void pendingMutationCount().then(setPending);
    refresh();
    window.addEventListener("online", refresh);
    window.addEventListener("offline", refresh);
    window.addEventListener("routivity-sync", refresh);
    return () => {
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", refresh);
      window.removeEventListener("routivity-sync", refresh);
    };
  }, []);

  if (!offline && !pending) return null;
  return <div className="offline-banner" role="status">{offline ? "Offline — showing saved trip data. New expenses are saved on this device and will sync automatically." : `${pending} change${pending === 1 ? "" : "s"} waiting to sync.`}</div>;
}
