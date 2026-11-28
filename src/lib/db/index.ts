import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema";
import { recordDbQuery } from "@/lib/observability/itinerary-timing";

const connectionString = process.env.DATABASE_URL;
export const db = connectionString
  ? drizzle(
      postgres(connectionString, {
        max: 5,
        prepare: false,
        debug: () => recordDbQuery(),
      }),
      { schema },
    )
  : null;
