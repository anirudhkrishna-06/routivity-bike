"use client";
/* eslint-disable react-hooks/set-state-in-effect */
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, BarChart3, CalendarDays, CircleDollarSign, LogOut, Plus, UserRound, WalletCards } from "lucide-react";
import gsap from "gsap";
import { ItineraryWorkspace } from "./itinerary-workspace";
import { ItineraryTools } from "./scheduling-panel";
import { FuelIntelligence } from "./fuel-intelligence";
import { MoneySettlementWorkspace } from "./money-settlement-workspace";
import { BudgetWorkspace } from "./budget-workspace";
import { AnalyticsWorkspace } from "./analytics-workspace";
import { TripNowDashboard } from "./trip-now-dashboard";
import { LiveLocationConsent } from "./live-location-consent";
import { LoadingScreen } from "./loading-screen";
import { ExpenseModal } from "./expense-modal";
import { preloadBikeLoader } from "./bike-loader";
import { GreenMountainFar, GreenMountainNear } from "./lively-container";
type Trip = { id: string; name: string; startDate: string; endDate: string; currency: string; timezone: string; members: number; distanceKm: number | null };
type Props = { user: { name: string; email: string }; trips: Trip[]; initialTripId?: string; initialView?: "Analytics" };
const SchedulingPanel = ItineraryTools;
const tabs = [{ label: "Itinerary", icon: CalendarDays }, { label: "Budget", icon: WalletCards }, { label: "Settlements", icon: CircleDollarSign }, { label: "Analytics", icon: BarChart3 }];
function date(value: string) { return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value + "T00:00:00")); }
function dateParts(value: string) { const parts = new Intl.DateTimeFormat("en-US", { day: "2-digit", month: "short", year: "numeric" }).formatToParts(new Date(value + "T00:00:00")); return { day: parts.find((part) => part.type === "day")?.value || "—", month: parts.find((part) => part.type === "month")?.value || "—", year: parts.find((part) => part.type === "year")?.value || "—" }; }
function tripDays(start: string, end: string) { return Math.max(1, Math.round((new Date(end + "T00:00:00").getTime() - new Date(start + "T00:00:00").getTime()) / 86400000) + 1); }
function AnimatedMetric({ value }: { value: number }) { const valueRef = useRef<HTMLSpanElement>(null); useEffect(() => { if (!valueRef.current) return; const target = { value: 0 }; const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches; const tween = gsap.to(target, { value, duration: reduced ? 0 : 1.15, delay: 0.1, ease: "power3.out", onUpdate: () => { if (valueRef.current) valueRef.current.textContent = Math.round(target.value).toLocaleString("en-IN"); } }); return () => { tween.kill(); }; }, [value]); return <span className="trip-metric-value" ref={valueRef}>0</span>; }
function tripStatus(trip: Trip) { const today = new Date().toISOString().slice(0, 10); return today < trip.startDate ? "UPCOMING" : today > trip.endDate ? "PAST" : "ACTIVE"; }
export function AppShell({ user, trips, initialTripId, initialView }: Props) {
  const router = useRouter();
  const [active, setActive] = useState(initialView || "Trip Now");
  const [profileOpen, setProfileOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selectedTripId, setSelectedTripId] = useState(initialTripId && trips.some((trip) => trip.id === initialTripId) ? initialTripId : undefined);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [expenseCategory, setExpenseCategory] = useState<string | undefined>();
  const hubRef = useRef<HTMLElement>(null);
  const selectedTrip = trips.find((trip) => trip.id === selectedTripId);

  useEffect(() => {
    if (selectedTrip || !hubRef.current) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ctx = gsap.context(() => {
      if (reduced) { gsap.set(".hub-entrance", { opacity: 1, y: 0 }); return; }
      gsap.fromTo(".hub-entrance", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.65, stagger: 0.08, ease: "power3.out" });
      gsap.to(".hub-route", { strokeDashoffset: -180, duration: 20, repeat: -1, ease: "none" });
      gsap.to(".hub-contour, .hub-orb", { y: 10, rotation: 1.2, duration: 9, repeat: -1, yoyo: true, ease: "sine.inOut", stagger: 0.15 });
      gsap.to(".hub-waypoint", { scale: 1.35, opacity: 0.9, duration: 2.4, repeat: -1, yoyo: true, ease: "sine.inOut", stagger: 0.4 });
    }, hubRef);
    return () => ctx.revert();
  }, [selectedTrip]);

  useEffect(() => {
    preloadBikeLoader();
    document.documentElement.dataset.theme = "light";
    window.localStorage.removeItem("routivity-theme");
  }, []);

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    try {
      for (let index = sessionStorage.length - 1; index >= 0; index -= 1) {
        const key = sessionStorage.key(index);
        if (key?.startsWith("routivity-location-login-")) sessionStorage.removeItem(key);
      }
    } catch {}
    navigator.serviceWorker?.controller?.postMessage({ type: "CLEAR_USER_DATA" });
    router.push("/sign-in");
  }

  function selectTrip(id: string) {
    setLoading(true);
    if (typeof window !== "undefined") window.history.replaceState(null, "", `/?trip=${id}`);
    window.setTimeout(() => {
      setSelectedTripId(id);
      setActive("Trip Now");
      setLoading(false);
    }, 420);
  }

  function go(label: string) {
    if (!selectedTrip) return;
    setLoading(true);
    window.setTimeout(() => {
      setActive(label);
      setLoading(false);
    }, 260);
  }

  function triggerHaptic() {
    if (typeof window !== "undefined" && "vibrate" in navigator) {
      try {
        navigator.vibrate?.(22);
      } catch {}
    }
  }

  function openExpenses(category?: string) {
    triggerHaptic();
    setExpenseCategory(category);
    setExpenseModalOpen(true);
  }

  function goToAllTrips() {
    setLoading(true);
    if (typeof window !== "undefined") window.history.replaceState(null, "", "/");
    window.setTimeout(() => {
      setSelectedTripId(undefined);
      setActive("Trip Now");
      setLoading(false);
    }, 260);
  }

  function goToTripNow() {
    if (active === "Trip Now") { goToAllTrips(); return; }
    go("Trip Now");
  }

  return (
    <main className={`app${selectedTrip ? "" : " all-trips"}`}>
      <div className="app-frame">
        <header className="topbar">
          {selectedTrip && (
            <button
              className="topbar-back"
              onClick={goToTripNow}
              aria-label={active === "Trip Now" ? "Back to all trips" : "Back to Trip Now dashboard"}
              title={active === "Trip Now" ? "Back to all trips" : "Back to Trip Now dashboard"}
            >
              <ArrowLeft size={18} />
            </button>
          )}
          {selectedTrip && <button className="brand-home" onClick={goToAllTrips} aria-label="Back to all trips">
            <Image
              src="/logo.png"
              alt="Routivity"
              width={112}
              height={41}
              priority
            />
          </button>}
          <div className="top-actions">
            <button
              className={selectedTrip ? "avatar" : "avatar hub-avatar"}
              onClick={() => setProfileOpen((open) => !open)}
              aria-label="Open profile menu"
            >
              {selectedTrip ? user.name.slice(0, 2).toUpperCase() : <UserRound size={18} strokeWidth={1.8} />}
            </button>
            {profileOpen && (
              <div className="profile-menu">
                <strong>{user.name}</strong>
                <span>{user.email}</span>
                <button onClick={() => void signOut()}>
                  <LogOut size={12} /> Log out
                </button>
              </div>
            )}
          </div>
        </header>

        {selectedTrip && (
          <LiveLocationConsent
            compact
            tripId={selectedTrip.id}
            tripStartDate={selectedTrip.startDate}
            tripTimezone={selectedTrip.timezone}
          />
        )}

        {!selectedTrip ? (
          <section className="trip-hub all-trips-hub" ref={hubRef}>
            <div className="hub-ambient" aria-hidden="true">
              <span className="hub-orb hub-orb-warm" /><span className="hub-orb hub-orb-sage" />
              <svg className="hub-map" viewBox="0 0 760 700" preserveAspectRatio="none">
                <g className="hub-contours"><path d="M20 145c92-66 151-12 192 31s82 44 121 4" /><path d="M20 166c89-61 142-11 184 30s87 50 130 5" /><path d="M20 188c83-52 132-11 177 29s90 51 139 8" /><path d="M520 505c71-70 117-32 151 7s55 43 91 15" /></g>
                <path className="hub-route" d="M-20 387 C 140 510, 208 452, 300 330 S 475 125, 780 237" />
                <g className="hub-crosshairs"><path d="M54 195h12m-6-6v12M704 190h12m-6-6v12M61 530h12m-6-6v12M688 498h12m-6-6v12M380 146h12m-6-6v12" /></g>
                <g className="hub-waypoints">
                  <circle className="hub-waypoint" cx="216" cy="452" r="3" />
                  <circle className="hub-waypoint" cx="552" cy="164" r="3" />
                </g>
              </svg>
            </div>
            <div className="hub-hero hub-entrance">
              <Image className="hub-hero-logo" src="/logo.png" alt="routivity.ai" width={420} height={152} priority />
            </div>
            <div className="hub-action-grid">
              <Link className="hub-action-card add hub-entrance" href="/trips/new"><i><Plus size={15}/></i><span><b>ADD</b></span></Link>
              <Link className="hub-action-card join hub-entrance" href="/join"><i><ArrowLeft size={15}/></i><span><b>JOIN</b></span></Link>
            </div>
            {trips.length === 0 ? (
              <div className="empty-trip">
                <h2>No trips yet</h2>
                <p>Create your first trip</p>
              </div>
            ) : (
              <div className="trip-card-grid">
                {trips.map((trip) => {
                  const status = tripStatus(trip);
                  return (
                    <article
                      className="trip-hub-card hub-entrance"
                      key={trip.id}
                      style={{
                        position: "relative",
                        overflow: "hidden",
                        background: "linear-gradient(180deg, #ffffff 0%, #f7f9f7 100%)",
                      }}
                    >
                      {/* Animated Mountain & Road Background Layer */}
                      <div
                        aria-hidden="true"
                        style={{
                          position: "absolute",
                          inset: 0,
                          zIndex: 0,
                          pointerEvents: "none",
                          overflow: "hidden",
                        }}
                      >
                        <style>{`
                          .lively-ridge-svg {
                            width: 100%;
                            height: 100%;
                            display: block;
                          }
                          @keyframes mountainDriftSlow {
                            0% { transform: translateX(0); }
                            100% { transform: translateX(-50%); }
                          }
                          @keyframes mountainDriftFast {
                            0% { transform: translateX(0); }
                            100% { transform: translateX(-50%); }
                          }
                          @keyframes roadDashFlow {
                            0% { stroke-dashoffset: 48; }
                            100% { stroke-dashoffset: 0; }
                          }
                        `}</style>

                        {/* Far Mountain Ridge */}
                        <div
                          style={{
                            position: "absolute",
                            bottom: "12%",
                            left: 0,
                            width: "200%",
                            height: "52%",
                            display: "flex",
                            color: "rgba(8, 81, 17, 0.58)",
                            animation: "mountainDriftSlow 28s linear infinite",
                          }}
                        >
                          <div style={{ width: "50%", height: "100%", flexShrink: 0 }}>
                            <GreenMountainFar />
                          </div>
                          <div style={{ width: "50%", height: "100%", flexShrink: 0 }}>
                            <GreenMountainFar />
                          </div>
                        </div>

                        {/* Near Mountain Ridge */}
                        <div
                          style={{
                            position: "absolute",
                            bottom: "6%",
                            left: 0,
                            width: "200%",
                            height: "42%",
                            display: "flex",
                            color: "rgba(5, 56, 18, 0.43)",
                            animation: "mountainDriftFast 18s linear infinite",
                          }}
                        >
                          <div style={{ width: "50%", height: "100%", flexShrink: 0 }}>
                            <GreenMountainNear />
                          </div>
                          <div style={{ width: "50%", height: "100%", flexShrink: 0 }}>
                            <GreenMountainNear />
                          </div>
                        </div>

                        {/* Winding Animated Road */}
                        <svg
                          viewBox="0 0 400 120"
                          preserveAspectRatio="none"
                          style={{
                            position: "absolute",
                            bottom: 0,
                            left: 0,
                            width: "100%",
                            height: "34%",
                            display: "block",
                          }}
                        >
                          <path
                            d="M-20,115 C90,112 135,78 210,82 C285,86 320,104 420,96"
                            fill="none"
                            stroke="rgb(4, 5, 7)"
                            strokeWidth="18"
                            strokeLinecap="round"
                          />
                          <path
                            d="M-20,115 C90,112 135,78 210,82 C285,86 320,104 420,96"
                            fill="none"
                            stroke="rgba(255, 255, 255, 0.9)"
                            strokeWidth="2.4"
                            strokeDasharray="10 14"
                            strokeLinecap="round"
                            style={{
                              animation: "roadDashFlow 1.4s linear infinite",
                            }}
                          />
                        </svg>

                        {/* Contrast Wash Overlay */}
                        <div
                          style={{
                            position: "absolute",
                            inset: 0,
                            background:
                              "linear-gradient(180deg, rgba(255,255,255,0.85) 0%, rgba(255,255,255,0.45) 55%, rgba(255,255,255,0.35) 100%)",
                          }}
                        />
                      </div>

                      {/* Foreground Card Content */}
                      <div style={{ position: "relative", zIndex: 1 }}>
                        <div className="trip-card-line">
                          <span className={`trip-status ${status.toLowerCase()}`}>
                            <b />
                            {status}
                          </span>
                        </div>

                        {/* Fluid Heading & Dates Row */}
                        <div
                          className="trip-card-heading"
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: "clamp(8px, 3vw, 16px)",
                            marginTop: "12px",
                            marginBottom: "clamp(14px, 4vw, 20px)",
                          }}
                        >
                          <h2
                            style={{
                              margin: 0,
                              fontFamily: "'Inter', 'Helvetica Neue', Arial, sans-serif",
                              fontSize: "clamp(1.15rem, 4.5vw, 1.65rem)",
                              fontWeight: 700,
                              textTransform: "uppercase",
                              letterSpacing: "-0.02em",
                              lineHeight: 1.08,
                              color: "#11161d",
                              flex: "1 1 auto",
                              minWidth: 0,
                              wordBreak: "break-word",
                            }}
                          >
                            {trip.name}
                          </h2>

                          <div
                            className="trip-card-dates"
                            aria-label={`From ${date(trip.startDate)} to ${date(trip.endDate)}`}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "clamp(10px, 3vw, 18px)",
                              flexShrink: 0,
                            }}
                          >
                            {[
                              { label: "Start", value: trip.startDate },
                              { label: "End", value: trip.endDate },
                            ].map(({ label, value }) => {
                              const parts = dateParts(value);
                              return (
                                <div
                                  key={label}
                                  className="trip-date-block"
                                  style={{
                                    display: "grid",
                                    gridTemplateColumns: "auto auto",
                                    columnGap: "clamp(3px, 1vw, 5px)",
                                    alignItems: "center",
                                  }}
                                >
                                  <span
                                    style={{
                                      gridColumn: "1 / -1",
                                      textAlign: "center",
                                      fontSize: "clamp(0.72rem, 2.5vw, 0.85rem)",
                                      color: "#222",
                                      marginBottom: "2px",
                                    }}
                                  >
                                    {label}
                                  </span>

                                  <strong
                                    style={{
                                      gridRow: "span 2",
                                      fontSize: "clamp(1.45rem, 5.5vw, 2.1rem)",
                                      fontWeight: 400,
                                      lineHeight: 0.95,
                                      color: "#111",
                                    }}
                                  >
                                    {parts.day}
                                  </strong>

                                  <em
                                    style={{
                                      fontStyle: "normal",
                                      fontSize: "clamp(0.7rem, 2.4vw, 0.85rem)",
                                      fontWeight: 500,
                                      lineHeight: 1.1,
                                      color: "#ff5a4f",
                                      alignSelf: "end",
                                    }}
                                  >
                                    {parts.month}
                                  </em>

                                  <small
                                    style={{
                                      fontSize: "clamp(0.7rem, 2.4vw, 0.85rem)",
                                      lineHeight: 1.1,
                                      color: "#1e3a5f",
                                      alignSelf: "start",
                                    }}
                                  >
                                    {parts.year}
                                  </small>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Centered Members */}
                        <div
                          className="trip-card-meta"
                          style={{
                            display: "flex",
                            justifyContent: "center",
                            alignItems: "center",
                            marginBottom: "8px",
                            fontSize: "clamp(0.85rem, 3vw, 0.95rem)",
                            color: "#1a202c",
                            fontWeight: 500,
                          }}
                        >
                          <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                            <UserRound size={14} /> {trip.members}{" "}
                            {trip.members === 1 ? "member" : "members"}
                          </span>
                        </div>

                        {/* Fluid Centered Stats Row */}
                        <div
                          className="trip-card-stats"
                          aria-label="Trip summary"
                          style={{
                            display: "flex",
                            justifyContent: "center",
                            alignItems: "center",
                            gap: "clamp(8px, 2.5vw, 12px)",
                            fontSize: "clamp(0.92rem, 3.4vw, 1.1rem)",
                            fontWeight: 700,
                            color: "#162436",
                            whiteSpace: "nowrap",
                          }}
                        >
                          <span>
                            <b style={{ color: "#ff5a4f" }}>
                              <AnimatedMetric value={tripDays(trip.startDate, trip.endDate) ?? 0} />
                            </b>{" "}
                            Days
                          </span>
                          <i style={{ fontStyle: "normal", color: "#162436" }}>|</i>
                          <span>
                            <b style={{ color: "#ff5a4f" }}>
                              <AnimatedMetric
                                value={Math.max(0, (tripDays(trip.startDate, trip.endDate) ?? 0) - 1)}
                              />
                            </b>{" "}
                            Nights
                          </span>
                          <i style={{ fontStyle: "normal", color: "#162436" }}>|</i>
                          <span>
                            <b style={{ color: "#ff5a4f" }}>
                              <AnimatedMetric value={trip.distanceKm ?? 0} />
                            </b>{" "}
                            Kms
                          </span>
                        </div>

                        <div className="trip-card-footer">
                          <span className="trip-card-route">
                            <CalendarDays size={14} /> Full route overview
                          </span>
                          <button className="open-trip" onClick={() => selectTrip(trip.id)}>
                            Open<span>↗</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        ) : active === "Trip Now" ? (
          <TripNowDashboard tripId={selectedTrip.id} onOpenExpenses={openExpenses} />
        ) : active === "Itinerary" ? (
          <ItineraryWorkspace tripId={selectedTrip.id} tripTimezone={selectedTrip.timezone} />
        ) : active === "Budget" ? (
          <>
            <BudgetWorkspace tripId={selectedTrip.id} trip={selectedTrip} onAddExpense={() => openExpenses()} />
            <FuelIntelligence tripId={selectedTrip.id} />
          </>
        ) : active === "Settlements" ? (
          <MoneySettlementWorkspace tripId={selectedTrip.id} />
        ) : active === "Analytics" ? (
          <AnalyticsWorkspace
            tripId={selectedTrip.id}
            onOpenSettings={() => router.push(`/trip/${selectedTrip.id}/settings`)}
          />
        ) : (
          <TripNowDashboard tripId={selectedTrip.id} onOpenExpenses={openExpenses} />
        )}

        {selectedTrip && (
          <nav className="bottom-nav">
            {tabs.slice(0, 2).map(({ label, icon: Icon }) => (
              <button
                key={label}
                className={active === label ? "nav-item active" : "nav-item"}
                onClick={() => go(label)}
              >
                <Icon size={20} />
                <span>{label}</span>
              </button>
            ))}
            <button
              className="fab"
              onClick={() => openExpenses()}
              aria-label="Add expense"
            >
              <Plus size={25} />
            </button>
            {tabs.slice(2).map(({ label, icon: Icon }) => (
              <button
                key={label}
                className={active === label ? "nav-item active" : "nav-item"}
                onClick={() => go(label)}
              >
                <Icon size={20} />
                <span>{label}</span>
              </button>
            ))}
          </nav>
        )}

        {expenseModalOpen && selectedTrip && (
          <ExpenseModal
            tripId={selectedTrip.id}
            initialCategory={expenseCategory}
            onClose={() => setExpenseModalOpen(false)}
            onSaved={() => {
              setExpenseModalOpen(false);
              window.dispatchEvent(new CustomEvent("routivity-refresh"));
            }}
          />
        )}
      </div>
      {loading && <LoadingScreen />}
    </main>
  );
}
