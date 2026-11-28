import { NextResponse } from "next/server";
import { createActivity, deleteActivity, duplicateActivity, getItineraryVersion, importTrip, moveActivity, updateActivity } from "@/app/actions/trips";
import { createExpense, editExpense, reverseExpense } from "@/app/actions/money";
import { withItineraryTiming } from "@/lib/observability/itinerary-timing";

async function itineraryResponse(result: unknown, tripId: string) {
  const body = result && typeof result === "object" && !Array.isArray(result) ? { ...(result as Record<string, unknown>) } : { result };
  return NextResponse.json({ ...body, meta: { itineraryVersion: await getItineraryVersion(tripId) } });
}

export async function POST(request: Request) {
  return withItineraryTiming(async () => { try {
    const body = await request.json() as { type: string; payload: Record<string, unknown> };
    if (body.type === "import-itinerary") { const result = await importTrip(body.payload as Parameters<typeof importTrip>[0]); return itineraryResponse(result, (result as { tripId: string }).tripId); }
    if (body.type === "create-activity") { const result = await createActivity(body.payload as Parameters<typeof createActivity>[0]); return itineraryResponse(result, (body.payload as { tripId: string }).tripId); }
    if (body.type === "update-activity") { const result = await updateActivity(body.payload as Parameters<typeof updateActivity>[0]); return itineraryResponse(result, (body.payload as { tripId: string }).tripId); }
    if (body.type === "delete-activity") { const result = await deleteActivity(body.payload as Parameters<typeof deleteActivity>[0]); return itineraryResponse(result, (body.payload as { tripId: string }).tripId); }
    if (body.type === "duplicate-activity") { const result = await duplicateActivity(body.payload as Parameters<typeof duplicateActivity>[0]); return itineraryResponse(result, (body.payload as { tripId: string }).tripId); }
    if (body.type === "move-activity") { const result = await moveActivity(body.payload as Parameters<typeof moveActivity>[0]); return itineraryResponse(result, (body.payload as { tripId: string }).tripId); }
    if (body.type === "create-expense") return NextResponse.json(await createExpense(body.payload as Parameters<typeof createExpense>[0]));
    if (body.type === "edit-expense") return NextResponse.json(await editExpense(body.payload as Parameters<typeof editExpense>[0]));
    if (body.type === "reverse-expense") return NextResponse.json(await reverseExpense(body.payload as Parameters<typeof reverseExpense>[0]));
    return NextResponse.json({ error: "Unknown mutation type." }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Sync failed." }, { status: 400 });
  } });
}
