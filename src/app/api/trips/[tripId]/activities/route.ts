import { NextResponse } from "next/server";
import {
  createActivity,
  deleteActivity,
  duplicateActivity,
  getItineraryVersion,
  listTripItinerary,
  moveActivity,
  restoreActivity,
  splitTravel,
  updateActivity,
} from "@/app/actions/trips";
import { getOrSetCache } from "@/lib/cache";
import { withItineraryTiming } from "@/lib/observability/itinerary-timing";

function mutationBody(result: unknown, itineraryVersion: number) {
  return result && typeof result === "object" && !Array.isArray(result)
    ? { ...(result as Record<string, unknown>), meta: { itineraryVersion } }
    : { result, meta: { itineraryVersion } };
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ tripId: string }> },
) {
  return withItineraryTiming(async () => {
    try {
    const { tripId } = await params;
    const itineraryVersion = await getItineraryVersion(tripId);
    const etag = `W/"itin-${itineraryVersion}"`;
    if (request.headers.get("if-none-match") === etag) {
      return new Response(null, { status: 304, headers: { ETag: etag } });
    }
    const itinerary = await getOrSetCache(
      `trip:${tripId}:itinerary:v${itineraryVersion}`,
      300,
      async () => {
        return listTripItinerary(tripId);
      },
    );
    const response = NextResponse.json(itinerary);
    response.headers.set("ETag", etag);
    return response;
    } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Unable to load itinerary.",
      },
      { status: 400 },
    );
    }
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ tripId: string }> },
) {
  return withItineraryTiming(async () => {
    try {
    const { tripId } = await params;
    const body = (await request.json()) as {
      operation?: string;
      payload: Record<string, unknown>;
    };
    const payload = { ...body.payload, tripId };
    let result: unknown;
    if (body.operation === "create") result = await createActivity(payload as Parameters<typeof createActivity>[0]);
    else if (body.operation === "split") result = await splitTravel(payload as Parameters<typeof splitTravel>[0]);
    else if (body.operation === "update") result = await updateActivity(payload as Parameters<typeof updateActivity>[0]);
    else if (body.operation === "delete") result = await deleteActivity(payload as Parameters<typeof deleteActivity>[0]);
    else if (body.operation === "restore") result = await restoreActivity(payload as Parameters<typeof restoreActivity>[0]);
    else if (body.operation === "duplicate") result = await duplicateActivity(payload as Parameters<typeof duplicateActivity>[0]);
    else if (body.operation === "move") result = await moveActivity(payload as Parameters<typeof moveActivity>[0]);
    else return NextResponse.json({ error: "Unknown activity operation." }, { status: 400 });
    return NextResponse.json(mutationBody(result, await getItineraryVersion(tripId)));
    } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Unable to save activity.",
      },
      { status: 400 },
    );
    }
  });
}
