"use client";

import { useState } from "react";
import { usePwaInstall } from "@/hooks/usePwaInstall";

export default function InstallPrompt() {
  const { platform, canTriggerNativePrompt, triggerNativeInstall } = usePwaInstall();
  const [showIOSHelp, setShowIOSHelp] = useState(false);

  if (!canTriggerNativePrompt && platform !== "ios") return null;

  async function handleInstall() {
    if (canTriggerNativePrompt) {
      await triggerNativeInstall();
    } else if (platform === "ios") {
      setShowIOSHelp(true);
    }
  }

  return <>
    <button className="pwa-install-button" type="button" onClick={() => void handleInstall()} aria-label="Install Routivity" title="Install Routivity">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 21h14" /></svg>
    </button>
    {showIOSHelp && <div className="pwa-ios-dialog" role="dialog" aria-modal="true" aria-labelledby="ios-install-title"><div><h2 id="ios-install-title">Install Routivity</h2><p>Open this website in Safari, tap Share, choose Add to Home Screen, then tap Add.</p><button type="button" onClick={() => setShowIOSHelp(false)}>Close</button></div></div>}
  </>;
}
