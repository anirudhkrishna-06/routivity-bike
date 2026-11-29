"use client";

import { useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { usePwaInstall } from "@/hooks/usePwaInstall";

export default function InstallBanner() {
  const pathname = usePathname();
  const { isVisible, platform, canTriggerNativePrompt, triggerNativeInstall, dismissPrompt } = usePwaInstall();
  const [manualAndroid, setManualAndroid] = useState(false);
  if (!isVisible || pathname === "/sign-in" || pathname === "/join" || pathname.startsWith("/invite")) return null;
  async function install() { if (await triggerNativeInstall() === "unavailable") setManualAndroid(true); }
  return <aside className="pwa-install-banner" role="dialog" aria-labelledby="pwa-install-title" aria-describedby="pwa-install-description"><div className="pwa-install-card"><div className="pwa-install-heading"><Image src="/icons/android-chrome-192x192.png" alt="" width={44} height={44} /><div><h2 id="pwa-install-title">Install Routivity</h2><p id="pwa-install-description">Faster access, offline support, and a focused trip view.</p></div><button className="pwa-install-close" type="button" onClick={dismissPrompt} aria-label="Dismiss installation prompt">×</button></div>{platform === "ios" ? <div className="pwa-install-help"><strong>Install on iPhone or iPad</strong><ol><li>Tap the <b>Share</b> button in your browser.</li><li>Choose <b>Add to Home Screen</b>.</li></ol></div> : platform === "android-chromium" ? manualAndroid ? <div className="pwa-install-help"><strong>Install from your browser menu</strong><ol><li>Open the browser menu <b>⋮</b>.</li><li>Tap <b>Install app</b> or <b>Add to Home screen</b>.</li></ol></div> : <div className="pwa-install-actions"><button type="button" onClick={dismissPrompt}>Not now</button><button type="button" className="primary" onClick={() => void install()}>{canTriggerNativePrompt ? "Install app" : "How to install"}</button></div> : null}</div></aside>;
}
