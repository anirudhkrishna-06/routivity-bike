ALTER TABLE "trips"
  ADD COLUMN IF NOT EXISTS "itinerary_version" integer NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "activities_trip_sort_active_idx"
  ON "activities" ("trip_id", "sort_order")
  WHERE "archived" = false;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "activities_day_time_active_idx"
  ON "activities" ("day_id", "start_time", "end_time")
  WHERE "archived" = false;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "expenses_trip_activity_idx"
  ON "expenses" ("trip_id", "activity_id");
