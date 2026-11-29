import { redirect } from "next/navigation";
import { connection } from "next/server";
import { and, count, eq, inArray, sum } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { activities, participants, trips } from "@/lib/db/schema";
import { AppShell } from "@/components/app-shell";

export const instant = false;

export default async function Home({ searchParams }: { searchParams: Promise<{ trip?: string; view?: string }> }) {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  if (!db) return <main className="empty-state"><h1>Database unavailable</h1><p>Configure DATABASE_URL to continue.</p></main>;

  const uniqueTrips = await db.selectDistinct({
    id: trips.id,
    name: trips.name,
    startDate: trips.startDate,
    endDate: trips.endDate,
    currency: trips.currency,
    timezone: trips.timezone,
  }).from(trips).innerJoin(participants, and(eq(participants.tripId, trips.id), eq(participants.userId, user.id), eq(participants.status, "active")));

  const tripIds = uniqueTrips.map((trip) => trip.id);
  const [memberRows, distanceRows] = tripIds.length
    ? await Promise.all([
        db
          .select({ tripId: participants.tripId, members: count() })
          .from(participants)
          .where(and(inArray(participants.tripId, tripIds), eq(participants.status, "active")))
          .groupBy(participants.tripId),
        db
          .select({ tripId: activities.tripId, distanceKmMilli: sum(activities.distanceKmMilli) })
          .from(activities)
          .where(and(inArray(activities.tripId, tripIds), eq(activities.archived, false)))
          .groupBy(activities.tripId),
      ])
    : [[], []];
  const membersByTrip = new Map(memberRows.map((row) => [row.tripId, row.members]));
  const distanceByTrip = new Map(distanceRows.map((row) => [row.tripId, row.distanceKmMilli == null ? null : Number(row.distanceKmMilli) / 1000]));
  const tripsWithStats = uniqueTrips.map((trip) => ({
    ...trip,
    members: Number(membersByTrip.get(trip.id) || 0),
    distanceKm: distanceByTrip.get(trip.id) ?? null,
  }));

  const query = await searchParams;
  const todayByTrip = (timezone: string) => new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date());
  const activeTrip = uniqueTrips.find((trip) => {
    const today = todayByTrip(trip.timezone);
    return today >= trip.startDate && today <= trip.endDate;
  });
  return <AppShell user={{ name: user.name, email: user.email }} trips={tripsWithStats} initialTripId={query.trip || activeTrip?.id} initialView={query.view === "analytics" ? "Analytics" : undefined} />;
}

