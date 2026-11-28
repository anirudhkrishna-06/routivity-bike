"use client";
/* eslint-disable react-hooks/set-state-in-effect */

import { useCallback, useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event { readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>; prompt(): Promise<void>; }
export type PlatformType = "android-chromium" | "ios" | "other";
const DISMISS_STORAGE_KEY = "routivity_pwa_prompt_dismissed_at";
const COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000;
const SHOW_DELAY_MS = 4500;

function isStandalone() { return window.matchMedia("(display-mode: standalone)").matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone); }

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [platform, setPlatform] = useState<PlatformType>("other");
  const [standalone, setStandalone] = useState(true);
  const [isVisible, setIsVisible] = useState(false);
  useEffect(() => { const currentStandalone = isStandalone(); setStandalone(currentStandalone); if (currentStandalone) return; const ua = navigator.userAgent.toLowerCase(); setPlatform(/iphone|ipad|ipod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) ? "ios" : /android/.test(ua) ? "android-chromium" : "other"); }, []);
  useEffect(() => { if (standalone) return; const onBeforeInstallPrompt = (event: Event) => { event.preventDefault(); setDeferredPrompt(event as BeforeInstallPromptEvent); setPlatform("android-chromium"); }; const onAppInstalled = () => { setDeferredPrompt(null); setIsVisible(false); setStandalone(true); }; window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt); window.addEventListener("appinstalled", onAppInstalled); return () => { window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt); window.removeEventListener("appinstalled", onAppInstalled); }; }, [standalone]);
  useEffect(() => { if (standalone || platform === "other") return; try { const dismissedAt = Number(localStorage.getItem(DISMISS_STORAGE_KEY)); if (dismissedAt && Date.now() - dismissedAt < COOLDOWN_MS) return; } catch {} const timer = window.setTimeout(() => setIsVisible(true), SHOW_DELAY_MS); return () => window.clearTimeout(timer); }, [platform, standalone]);
  const dismissPrompt = useCallback(() => { setIsVisible(false); try { localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now())); } catch {} }, []);
  const triggerNativeInstall = useCallback(async () => { if (!deferredPrompt) return "unavailable" as const; await deferredPrompt.prompt(); const { outcome } = await deferredPrompt.userChoice; setDeferredPrompt(null); if (outcome === "accepted") setIsVisible(false); else dismissPrompt(); return outcome; }, [deferredPrompt, dismissPrompt]);
  return { isVisible, platform, canTriggerNativePrompt: Boolean(deferredPrompt), triggerNativeInstall, dismissPrompt };
}
