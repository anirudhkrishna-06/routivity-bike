"use client";

import Image from "next/image";
import { FormEvent, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import InstallPrompt from "@/components/pwa/install-prompt";
import { BikeLoader } from "@/components/bike-loader";
import { LoadingScreen } from "@/components/loading-screen";
import gsap from "gsap";

type Mode = "login" | "register" | "magic";
type Stage = "intro" | "route" | "share" | "together" | "auth";

const onboardingSlides = [
  {
    id: "route" as const,
    eyebrow: "THE WHOLE WAY",
    title: "The route, made easy.",
    description: "Plans, places, and the next turn—beautifully clear for everyone riding along.",
    action: "Keep exploring",
  },
  {
    id: "share" as const,
    eyebrow: "KEEP THEM CLOSE",
    title: "Share the journey.",
    description: "Let loved ones follow along, even when they are not part of the trip.",
    action: "One more thing",
  },
  {
    id: "together" as const,
    eyebrow: "BETTER TOGETHER",
    title: "More road. Less sorting.",
    description: "Bring the crew together with shared plans, stays, spends, and stories.",
    action: "Get started",
  },
];

function RideExploreIllustration() {
  return (
    <svg
      className="rtv-art-svg"
      viewBox="0 0 340 215"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Organic Soft Green Frame (Inspired by Screen 1) */}
      <path
        d="M46 112C35 64 78 18 148 14C218 10 294 36 303 98C312 160 258 202 178 204C98 206 57 160 46 112Z"
        fill="#E3F0E6"
      />
      {/* Warm Sun */}
      <circle cx="242" cy="56" r="20" fill="#F6C75F" />
      <circle cx="242" cy="56" r="28" fill="#F6C75F" fillOpacity="0.22" />

      {/* Distant Mountain Ridges */}
      <path
        d="M58 148L116 74L164 132L206 86L284 152C264 184 224 202 176 203C118 204 76 180 58 148Z"
        fill="#285F48"
      />
      <path
        d="M116 74L142 106L127 112L116 98L104 114L93 107L116 74Z"
        fill="#FFFEFA"
        fillOpacity="0.85"
      />
      <path
        d="M206 86L225 109L214 114L206 103L196 114L188 108L206 86Z"
        fill="#FFFEFA"
        fillOpacity="0.85"
      />

      {/* Rolling Warm Foothills */}
      <path
        d="M64 156C106 134 156 144 204 162C236 174 264 168 282 154C262 186 222 203 176 204C122 204 82 184 64 156Z"
        fill="#E8794A"
      />

      {/* Winding Mountain Switchback Road */}
      <path
        d="M142 203C144 182 194 176 190 160C186 145 138 146 144 131"
        stroke="#19231D"
        strokeWidth="12"
        strokeLinecap="round"
      />
      <path
        d="M142 203C144 182 194 176 190 160C186 145 138 146 144 131"
        stroke="#F6C75F"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="5 6"
      />

      {/* Waypoint Pins for Group Travel */}
      <g transform="translate(132, 102)">
        <path
          d="M12 0C5.37 0 0 5.37 0 12C0 20.25 12 30 12 30C12 30 24 20.25 24 12C24 5.37 18.63 0 12 0Z"
          fill="#E8794A"
        />
        <circle cx="12" cy="11.5" r="4.5" fill="#FFFEFA" />
      </g>
      <g transform="translate(218, 120)">
        <circle cx="9" cy="9" r="9" fill="#FFFEFA" />
        <circle cx="9" cy="9" r="5" fill="#285F48" />
      </g>
    </svg>
  );
}

function WaveHorizonIllustration() {
  return (
    <svg
      className="rtv-art-svg"
      viewBox="0 0 440 132"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Soft Sky Clouds */}
      <rect x="44" y="22" width="44" height="10" rx="5" fill="#FFFEFA" fillOpacity="0.85" />
      <rect x="330" y="16" width="54" height="11" rx="5.5" fill="#FFFEFA" fillOpacity="0.85" />

      {/* Warm Sun */}
      <circle cx="356" cy="48" r="16" fill="#F6C75F" />

      {/* Ridge Silhouette */}
      <path
        d="M0 78L64 38L124 74L196 32L278 76L348 44L440 82V114H0V78Z"
        fill="#285F48"
      />
      <path
        d="M196 32L222 50L208 55L196 46L184 55L172 49L196 32Z"
        fill="#FFFEFA"
        fillOpacity="0.8"
      />

      {/* Terracotta Trail Band */}
      <path
        d="M0 84C92 68 178 96 276 82C344 72 396 76 440 86V118H0V84Z"
        fill="#E8794A"
      />

      {/* Curved Wave Transition into Paper Card (Inspired by Screen 2) */}
      <path
        d="M0 94C112 74 226 126 440 104V132H0V94Z"
        fill="#FFFEFA"
      />

      {/* Dashed Route Line on the Trail */}
      <path
        d="M28 84C118 74 202 98 302 86"
        stroke="#F6C75F"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray="6 7"
      />
    </svg>
  );
}

function CompassCrewIllustration() {
  return (
    <svg
      className="rtv-art-svg"
      viewBox="0 0 320 132"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Organic Backdrop Shape (Inspired by Screen 3) */}
      <path
        d="M78 66C72 32 108 10 162 10C216 10 254 34 248 68C242 102 204 124 158 124C112 124 84 100 78 66Z"
        fill="#E3F0E6"
      />
      {/* Sun & Horizon Arc */}
      <circle cx="212" cy="36" r="13" fill="#F6C75F" />
      <path
        d="M96 92C126 72 194 72 224 92"
        stroke="#285F48"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Editorial Compass Dial */}
      <circle cx="160" cy="66" r="34" fill="#FFFEFA" stroke="#285F48" strokeWidth="3" />
      <circle cx="160" cy="66" r="26" stroke="#E6E9E1" strokeWidth="1.5" strokeDasharray="3 3" />
      {/* Compass Needle */}
      <path d="M160 44L167 66L160 62L153 66L160 44Z" fill="#E8794A" />
      <path d="M160 88L167 66L160 70L153 66L160 88Z" fill="#285F48" />
      <circle cx="160" cy="66" r="4" fill="#F6C75F" stroke="#19231D" strokeWidth="1.5" />

      {/* Crew Dots */}
      <circle cx="110" cy="66" r="6" fill="#E8794A" />
      <circle cx="210" cy="66" r="6" fill="#285F48" />
    </svg>
  );
}

function LeafWatermark({ className }: { className: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 110"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M8 102C12 62 30 28 56 8C54 46 38 80 8 102Z"
        fill="#E3F0E6"
      />
      <path
        d="M8 102C24 72 38 44 56 8"
        stroke="#285F48"
        strokeOpacity="0.22"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function FeatureIllustration({ stage }: { stage: "route" | "share" | "together" }) {
  if (stage === "route") return <RideExploreIllustration />;
  if (stage === "share") return <WaveHorizonIllustration />;
  return <CompassCrewIllustration />;
}

function OnboardingFeature({
  slide,
  onNext,
}: {
  slide: (typeof onboardingSlides)[number];
  onNext: () => void;
}) {
  return (
    <div className="rtv-onboarding-screen">
      <div className={`rtv-art-header rtv-art-header--${slide.id}`}>
        <FeatureIllustration stage={slide.id} />
      </div>
      <div className="rtv-card-body rtv-onboarding-copy">
        <span className="rtv-eyebrow">{slide.eyebrow}</span>
        <h1 className="rtv-title">{slide.title}</h1>
        <p className="rtv-subtitle">{slide.description}</p>
        <button type="button" className="rtv-btn-primary" onClick={onNext}>
          {slide.action} <span aria-hidden="true">→</span>
        </button>
      </div>
    </div>
  );
}

export default function SignInPage() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("intro");
  const [mode, setMode] = useState<Mode>("login");
  const [error, setError] = useState("");
  const [magicLink, setMagicLink] = useState("");
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [typedIntro, setTypedIntro] = useState("");
  const authCardRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const context = gsap.context(() => {
      gsap.fromTo(
        ".rtv-auth-card > *:not(.rtv-card-leaf)",
        { autoAlpha: 0, y: 16 },
        { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.06, ease: "power3.out" },
      );
      gsap.fromTo(
        ".rtv-auth-logo",
        { autoAlpha: 0, y: -8 },
        { autoAlpha: 1, y: 0, duration: 0.65, ease: "power3.out" },
      );
    }, authCardRef);
    return () => context.revert();
  }, [stage, mode]);

  useLayoutEffect(() => {
    if (stage !== "intro") return;
    const text = "Make room for the good stuff.";
    let index = 0;
    const resetTimer = window.setTimeout(() => setTypedIntro(""), 0);
    const timer = window.setInterval(() => {
      index += 1;
      setTypedIntro(text.slice(0, index));
      if (index === text.length) window.clearInterval(timer);
    }, 62);
    return () => {
      window.clearTimeout(resetTimer);
      window.clearInterval(timer);
    };
  }, [stage]);

  function moveTo(nextStage: Stage) {
    if (nextStage === stage) return;
    gsap.to(".rtv-auth-card", {
      autoAlpha: 0,
      y: 12,
      duration: 0.18,
      ease: "power2.in",
      onComplete: () => {
        setStage(nextStage);
        window.requestAnimationFrame(() => {
          gsap.fromTo(
            ".rtv-auth-card",
            { autoAlpha: 0, y: -12 },
            { autoAlpha: 1, y: 0, duration: 0.55, ease: "power3.out" },
          );
        });
      },
    });
  }

  function switchMode(nextMode: Mode) {
    moveTo("auth");
    setMode(nextMode);
    setError("");
    setMagicLink("");
    setShowPassword(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setMagicLink("");

    const data = Object.fromEntries(new FormData(event.currentTarget));
    const endpoint =
      mode === "magic" ? "/api/auth/magic-link" : "/api/auth/" + mode;

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const payload = (await response.json()) as {
        error?: string;
        developmentLink?: string;
      };
      if (!response.ok) {
        setPending(false);
        setError(payload.error || "Unable to sign in.");
        return;
      }

      if (mode === "magic") {
        setPending(false);
        setMagicLink(
          payload.developmentLink ||
            "Check your email for a secure sign-in link."
        );
        return;
      }

      router.push("/");
    } catch {
      setPending(false);
      setError("Network error. Check your connection and try again.");
    }
  }

  const isMagic = mode === "magic";
  const isRegister = mode === "register";

  const stages: Stage[] = ["intro", "route", "share", "together", "auth"];
  const activeDotIndex = stages.indexOf(stage);
  const nextStage = stages[Math.min(activeDotIndex + 1, stages.length - 1)];

  return (
    <main className="rtv-auth-shell">
      <div className="rtv-auth-backdrop" aria-hidden="true" />

      {/* Top Bar: Routivity Vector Logo + Top-Right PWA Install Icon Button */}
      <header className="rtv-auth-topbar">
        <div className="rtv-auth-brand">
          <Image
            src="/logo.png"
            alt="Routivity"
            width={190}
            height={68}
            priority
            className="rtv-auth-logo"
          />
        </div>
        <div className="rtv-auth-pwa-slot">
          <InstallPrompt />
        </div>
      </header>

      {/* Main Stage (Single Card on Mobile/Tablet, Split Editorial + Card on Desktop) */}
      <div className="rtv-auth-stage">
        {/* Desktop Editorial Column */}
        <section
          className="rtv-desktop-editorial"
          aria-label="About Routivity"
        >
          <span className="rtv-eyebrow">GROUP EXPEDITIONS &amp; RIDES</span>
          <h2 className="rtv-desktop-headline">
            Every mile, waypoint, and split fuel stop in one calm place.
          </h2>
          <p className="rtv-desktop-copy">
            Built for motorcycle tours, overland convoys, and shared road
            trips—keep the route clear, the crew synced, and every shared
            expense settled without spreadsheets.
          </p>
          <div className="rtv-desktop-card-preview">
            <p className="rtv-journal-note" style={{ marginTop: 0 }}>
              “Less tab-juggling at fuel stops, more time on the ridge.”
            </p>
            <ul className="rtv-intro-pillars" style={{ marginTop: 12, marginBottom: 0 }}>
              <li className="rtv-intro-pillar">
                <span
                  className="rtv-pillar-dot"
                  style={{ backgroundColor: "#285F48" }}
                />
                Shared day-by-day route &amp; offline-ready itinerary
              </li>
              <li className="rtv-intro-pillar">
                <span
                  className="rtv-pillar-dot"
                  style={{ backgroundColor: "#E8794A" }}
                />
                Effortless fuel, stay &amp; meal splits across riders
              </li>
            </ul>
          </div>
        </section>

        {/* Interactive Onboarding / Auth Card */}
        <section ref={authCardRef} className="rtv-auth-card" aria-live="polite">
          <LeafWatermark className="rtv-card-leaf rtv-card-leaf--left" />
          <LeafWatermark className="rtv-card-leaf rtv-card-leaf--right" />

          {stage === "intro" ? (
            <>
              <div className="rtv-art-header rtv-art-header--intro">
                <RideExploreIllustration />
              </div>

              <div className="rtv-card-body">
                <span className="rtv-eyebrow">RIDE &amp; EXPLORE</span>
                <h1 className="rtv-title rtv-typing-title">
                  {typedIntro}<span className="rtv-caret" aria-hidden="true" />
                </h1>
                <p className="rtv-subtitle">Trips are better together.</p>
                <div className="rtv-intro-loader" aria-label="Preparing your journey">
                  <BikeLoader />
                </div>

                <button
                  type="button"
                  className="rtv-btn-primary"
                  onClick={() => moveTo("route")}
                >
                  Begin the journey <span aria-hidden="true">→</span>
                </button>
              </div>
            </>
          ) : stage !== "auth" ? (
            <OnboardingFeature
              slide={onboardingSlides.find((item) => item.id === stage) ?? onboardingSlides[0]}
              onNext={() => {
                const currentIndex = onboardingSlides.findIndex((item) => item.id === stage);
                moveTo(currentIndex === onboardingSlides.length - 1 ? "auth" : onboardingSlides[currentIndex + 1].id);
              }}
            />
          ) : (
            <>
              {/* Header Artwork changes smoothly between Sign In / Magic Link and Sign Up */}
              {isRegister ? (
                <div className="rtv-art-header rtv-art-header--signup">
                  <CompassCrewIllustration />
                </div>
              ) : (
                <div className="rtv-art-header rtv-art-header--wave">
                  <WaveHorizonIllustration />
                </div>
              )}

              <div className="rtv-card-body">

                <h1 className="rtv-title rtv-title--center">
                  {isMagic
                    ? "No password to remember."
                    : mode === "login"
                    ? "Back to the good stuff."
                    : "Create Account"}
                </h1>

                <p className="rtv-subtitle rtv-subtitle--center">
                  One calm place for the route, the people, and everything you
                  spend along the way.
                </p>

                <form className="rtv-form" onSubmit={submit}>
                  {isRegister && (
                    <div className="rtv-field">
                      <label className="rtv-label" htmlFor="rtv-name">
                        Full Name
                      </label>
                      <div className="rtv-input-wrap">
                        <input
                          id="rtv-name"
                          className="rtv-input"
                          name="name"
                          type="text"
                          required
                          autoComplete="name"
                          placeholder="Aarav Sharma"
                          disabled={pending}
                        />
                      </div>
                    </div>
                  )}

                  <div className="rtv-field">
                    <label className="rtv-label" htmlFor="rtv-email">
                      Email Address
                    </label>
                    <div className="rtv-input-wrap">
                      <input
                        id="rtv-email"
                        className="rtv-input"
                        name="email"
                        type="email"
                        required
                        autoComplete="email"
                        placeholder="rider@routivity.ai"
                        disabled={pending}
                      />
                    </div>
                  </div>

                  {!isMagic && (
                    <div className="rtv-field">
                      <div className="rtv-field-header">
                        <label className="rtv-label" htmlFor="rtv-password">
                          Password
                        </label>
                        {mode === "login" && (
                          <button
                            type="button"
                            className="rtv-inline-link"
                            onClick={() => switchMode("magic")}
                          >
                            Sign in with magic link
                          </button>
                        )}
                      </div>
                      <div className="rtv-input-wrap">
                        <input
                          id="rtv-password"
                          className="rtv-input rtv-input--has-toggle"
                          name="password"
                          type={showPassword ? "text" : "password"}
                          required
                          autoComplete={
                            mode === "login"
                              ? "current-password"
                              : "new-password"
                          }
                          placeholder="••••••••"
                          disabled={pending}
                        />
                        <button
                          type="button"
                          className="rtv-eye-btn"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={
                            showPassword ? "Hide password" : "Show password"
                          }
                          aria-pressed={showPassword}
                        >
                          {showPassword ? (
                            <svg
                              width="18"
                              height="18"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                              <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                              <line x1="1" y1="1" x2="23" y2="23" />
                            </svg>
                          ) : (
                            <svg
                              width="18"
                              height="18"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                              <circle cx="12" cy="12" r="3" />
                            </svg>
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {error && (
                    <div className="rtv-alert rtv-alert--error" role="alert">
                      {error}
                    </div>
                  )}

                  {magicLink && (
                    <div className="rtv-alert rtv-alert--success" role="status">
                      {magicLink.startsWith("http") ? (
                        <a href={magicLink}>Open your sign-in link</a>
                      ) : (
                        magicLink
                      )}
                    </div>
                  )}

                  <button
                    type="submit"
                    className={`rtv-btn-primary ${
                      isRegister ? "rtv-btn-primary--warm" : ""
                    }`}
                    disabled={pending}
                  >
                    {pending && (
                      <span className="rtv-spinner" aria-hidden="true" />
                    )}
                    {pending
                      ? "Working..."
                      : isMagic
                      ? "Email me a sign-in link"
                      : mode === "login"
                      ? "Sign In"
                      : "Create Account"}
                  </button>
                </form>

                <div className="rtv-mode-footer">
                  {isMagic ? (
                    <span>
                      Prefer your password?{" "}
                      <button
                        type="button"
                        className="rtv-mode-switch-btn"
                        onClick={() => switchMode("login")}
                      >
                        Use a password instead
                      </button>
                    </span>
                  ) : (
                    <span>
                      {mode === "login" ? "I'm a new traveler. " : "Already have an account? "}
                      <button
                        type="button"
                        className="rtv-mode-switch-btn"
                        onClick={() =>
                          switchMode(mode === "login" ? "register" : "login")
                        }
                      >
                        {mode === "login" ? "Create account" : "Sign in"}
                      </button>
                    </span>
                  )}

                  {isRegister && (
                    <span>
                      Want passwordless entry?{" "}
                      <button
                        type="button"
                        className="rtv-mode-switch-btn"
                        onClick={() => switchMode("magic")}
                      >
                        Sign in with a magic link
                      </button>
                    </span>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Bottom Step Indicators & Quick Navigation (Inspired by the 3-card template footer) */}
          <nav
            className="rtv-card-stepbar"
            aria-label="Onboarding and authentication steps"
          >
            <div className="rtv-step-dots">
              <button
                type="button"
                className={`rtv-step-dot ${
                  activeDotIndex === 0 ? "rtv-step-dot--active" : ""
                }`}
                onClick={() => {
                  setStage("intro");
                  setError("");
                  setMagicLink("");
                }}
                aria-label="Overview slide"
                aria-current={activeDotIndex === 0 ? "step" : undefined}
              />
              <button
                type="button"
                className={`rtv-step-dot ${
                  activeDotIndex === 1 ? "rtv-step-dot--active" : ""
                }`}
                onClick={() => moveTo("route")}
                aria-label="Route step"
                aria-current={activeDotIndex === 1 ? "step" : undefined}
              />
              <button
                type="button"
                className={`rtv-step-dot ${
                  activeDotIndex === 2 ? "rtv-step-dot--active" : ""
                }`}
                onClick={() => moveTo("share")}
                aria-label="Share step"
                aria-current={activeDotIndex === 2 ? "step" : undefined}
              />
              <button
                type="button"
                className={`rtv-step-dot ${activeDotIndex === 3 ? "rtv-step-dot--active" : ""}`}
                onClick={() => moveTo("together")}
                aria-label="Together step"
                aria-current={activeDotIndex === 3 ? "step" : undefined}
              />
              <button
                type="button"
                className={`rtv-step-dot ${activeDotIndex === 4 ? "rtv-step-dot--active" : ""}`}
                onClick={() => switchMode(mode)}
                aria-label="Sign in step"
                aria-current={activeDotIndex === 4 ? "step" : undefined}
              />
            </div>

            {stage !== "auth" ? (
              <button
                type="button"
                className="rtv-step-next"
                onClick={() => moveTo(nextStage)}
              >
                Next <span aria-hidden="true">→</span>
              </button>
            ) : mode === "login" || isMagic ? (
              <button
                type="button"
                className="rtv-step-next"
                onClick={() => switchMode("register")}
              >
                Sign up <span aria-hidden="true">→</span>
              </button>
            ) : (
              <button
                type="button"
                className="rtv-step-next"
                onClick={() => switchMode("login")}
              >
                Sign in <span aria-hidden="true">→</span>
              </button>
            )}
          </nav>
        </section>
      </div>

      <footer className="rtv-auth-footer">
        Routivity — Calm routes, clear splits, better journeys.
      </footer>
      {pending && <LoadingScreen label="Finding your trips…" />}
    </main>
  );
}
