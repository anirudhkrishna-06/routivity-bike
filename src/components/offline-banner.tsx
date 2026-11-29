"use client";
import { useOffline } from "next/offline";
import { useEffect, useState } from "react";
import { pendingMutationCount } from "@/lib/local-queue";

export function OfflineBanner() {
  // Sync changes are displayed in the Settings page OfflineQueuePanel instead of a persistent top banner.
  return null;
}
