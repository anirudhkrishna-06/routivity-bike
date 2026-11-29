"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bug,
  Download,
  GitMerge,
  Trash2,
  Users,
  WifiOff,
} from "lucide-react";
import { OfflineQueuePanel } from "./offline-queue-panel";
import { ExportCenter } from "./export-center";
import { ConflictCentre } from "./conflict-centre";
import { MembersPanel } from "./members-panel";
import { TripWatchSettings } from "./trip-watch/trip-watch-settings";

export function SettingsPanel({ tripId }: { tripId: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [debuggerEnabled, setDebuggerEnabled] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem("routivity-debugger-enabled") === "true";
    } catch {
      return false;
    }
  });

  function toggleDebugger(enabled: boolean) {
    setDebuggerEnabled(enabled);
    try {
      if (enabled) {
        window.localStorage.setItem("routivity-debugger-enabled", "true");
      } else {
        window.localStorage.removeItem("routivity-debugger-enabled");
      }
    } catch {}
  }

  async function remove() {
    if (
      !window.confirm(
        "Delete this trip, its itinerary, members, expenses, budgets, and settlements for everyone? This cannot be undone."
      )
    ) {
      return;
    }
    setPending(true);
    const response = await fetch(`/api/trips/${tripId}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "Deleted from trip settings" }),
    });
    const body = (await response.json()) as { error?: string };
    if (!response.ok) setError(body.error || "Unable to delete this trip.");
    else router.push("/");
    setPending(false);
  }

  return (
    <div className="settings-shell">
      

      <div className="settings-stack"><div className="settings-module settings-stagger" style={{ "--i": 1 } as React.CSSProperties}>
          
          <MembersPanel tripId={tripId} />
        </div>

        <div className="settings-module settings-stagger" style={{ "--i": 2 } as React.CSSProperties}>
          <TripWatchSettings tripId={tripId} />
        </div>

        <div className="settings-module settings-stagger" style={{ "--i": 3 } as React.CSSProperties}>
          
          <OfflineQueuePanel />
        </div>

        <div className="settings-module settings-stagger" style={{ "--i": 4 } as React.CSSProperties}>
          
          <ConflictCentre tripId={tripId} />
        </div>

        <div className="settings-module settings-stagger" style={{ "--i": 5 } as React.CSSProperties}>
          
          <ExportCenter tripId={tripId} />
        </div>

        <div className="settings-module settings-stagger" style={{ "--i": 6 } as React.CSSProperties}>
          <section className="settings-card">
            <div className="settings-card-head" style={{ justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", gap: "14px", alignItems: "flex-start" }}>
                <span className="settings-icon-badge" style={{ background: "#fef3e2", color: "#b45309" }}>
                  <Bug size={17} />
                </span>
                <div className="settings-card-title">
                  <h3>Dashboard Debugger (Testing Mode)</h3>
                  <p>
                    Enables the &ldquo;Preview as&rdquo; time-travel controls on the main dashboard for testing in production.
                  </p>
                </div>
              </div>
              <label style={{ display: "inline-flex", alignItems: "center", cursor: "pointer", marginLeft: "12px", flexShrink: 0 }}>
                <input
                  type="checkbox"
                  aria-label="Toggle Dashboard Debugger"
                  checked={debuggerEnabled}
                  onChange={(e) => toggleDebugger(e.target.checked)}
                  style={{ width: "20px", height: "20px", accentColor: "#285f48", cursor: "pointer" }}
                />
              </label>
            </div>
          </section>
        </div>

        <section
          className="settings-card settings-danger-zone settings-stagger"
          style={{ "--i": 7 } as React.CSSProperties}
        >
          <div className="settings-card-head">
            <span className="settings-icon-badge danger">
              <AlertTriangle size={17} />
            </span>
            <div className="settings-card-title">
              <h3>Delete trip</h3>
              <p>
                Removes the shared trip from every member account, including its itinerary,
                financial records, budgets, and settlement history.
              </p>
            </div>
          </div>

          {error && (
            <div className="money-error settings-error-banner" role="alert">
              <AlertTriangle size={14} />
              <span>{error}</span>
            </div>
          )}

          <div className="settings-danger-footer">
            <button
              type="button"
              className="danger-button"
              disabled={pending}
              onClick={() => void remove()}
            >
              <Trash2 size={15} />
              <span>{pending ? "Deleting…" : "Delete this trip for everyone"}</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

