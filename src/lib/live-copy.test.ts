import { describe, expect, it } from "vitest";
import { getLiveCopy } from "./live-copy";
import type { TripNowState } from "./trip-now";

const state = (overrides: Partial<TripNowState> = {}): TripNowState => ({ kind: "travelling", label: "TRAVELLING", title: "Ride", description: "Ride", date: "2026-09-23", activity: { id: "ride", date: "2026-09-23", dayNumber: 1, type: "TRAVEL", title: "Ride", destination: "Ratnagiri", status: "planned" }, ...overrides });

describe("live container copy", () => {
  it("uses parent-specific travel copy with the destination", () => {
    const copy = getLiveCopy({ audience: "parent", state: state(), place: "Ratnagiri" });
    expect(copy.title).toContain("Ratnagiri");
  });
  it("uses a pre-trip pool the day before departure", () => {
    const copy = getLiveCopy({ audience: "traveler", state: state({ kind: "day-before", activity: undefined }) });
    expect(copy.title).not.toContain("Ratnagiri");
  });
  it("keeps event copy tied to its place", () => {
    const copy = getLiveCopy({ audience: "parent", state: state({ kind: "exploring", activity: { ...state().activity!, type: "EXPLORATION", location: "Krishna Temple" } }), place: "Krishna Temple" });
    expect(copy.title).toMatch(/Krishna Temple|special|interesting|stopping/);
  });
});
