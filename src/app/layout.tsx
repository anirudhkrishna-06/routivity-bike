import "./globals.css";
import "../components/app-shell.css";
import "../components/settings-panel.css";
import "../components/lively-container.css";
import "../components/itinerary-workspace.css";
import "./phase2-overrides.css";
import "./auth.css";
import "./real-dashboard.css";
import "./trip-now-redesign.css";
import "./trip-now-polish.css";
import "./trip-now-actions.css";
import "./import-trip.css";
import "../components/money-workspace.css";
import "../components/settlement-workspace.css";
import "../components/money-hub.css";
import "./budget.css";
import "./danger.css";
import "./trip-settings.css";
import "./dashboard.css";
import "./money-actions.css";
import "./fuel-fields.css";
import "./payer-fields.css";
import "./fuel-intelligence.css";
import "./activity-editor.css";
import "./itinerary-redesign.css";
import "./layout-polish.css";
import "./pwa-install.css";
import "../components/trip-watch/trip-watch.css";
import ServiceWorkerRegistration from "../components/pwa/service-worker-registration";
import InstallBanner from "../components/pwa/install-banner";
import type { Metadata, Viewport } from "next";
import "./auth-redesign.css";

import { Patrick_Hand, Space_Grotesk } from "next/font/google";




const patrickHand = Patrick_Hand({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-journal",
});

const spaceGrotesk = Space_Grotesk({
  weight: ["500", "700"],
  subsets: ["latin"],
  variable: "--font-display",
});

export const metadata: Metadata = {
  // Preserve your existing title, description,
  // Open Graph and other metadata.

  applicationName: "Routivity",
  manifest: "/site.webmanifest",

  icons: {
    icon: [
      { url: "/favicon.ico" },
      {
        url: "/favicon-16x16.png",
        sizes: "16x16",
        type: "image/png"
      },
      {
        url: "/favicon-32x32.png",
        sizes: "32x32",
        type: "image/png"
      }
    ],
    apple: "/icons/apple-touch-icon.png"
  },

  appleWebApp: {
    capable: true,
    title: "Routivity",
    statusBarStyle: "default",
    startupImage: ["/icons/apple-touch-icon.png"]
  }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f7f7f2",
  colorScheme: "light"
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <meta name="color-scheme" content="light" />
        <style
          dangerouslySetInnerHTML={{
            __html: `
              :root, html, body {
                background-color: #f7f7f2 !important;
                color-scheme: light !important;
              }
            `,
          }}
        />
        <link rel="preconnect" href="https://fonts.cdnfonts.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://fonts.cdnfonts.com" />
        <link
          rel="stylesheet"
          href="https://fonts.cdnfonts.com/css/sf-pro-display"
        />
      </head>
      <body>
        <ServiceWorkerRegistration />
        <InstallBanner />
        {children}
      </body>
    </html>
  );
}
