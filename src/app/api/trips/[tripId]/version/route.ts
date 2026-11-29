import { NextResponse } from "next/server";
import { getItineraryVersion } from "@/app/actions/trips";
import { withItineraryTiming } from "@/lib/observability/itinerary-timing";

export async function GET(_: Request, { params }: { params: Promise<{ tripId: string }> }) {
  return withItineraryTiming(async () => { try {
    const { tripId } = await params;
    const itinerary = await getItineraryVersion(tripId);
    return NextResponse.json({ itinerary }, { headers: { "Cache-Control": "private, no-cache" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to load itinerary version." }, { status: 400, headers: { "Cache-Control": "private, no-cache" } });
  } });
}
