import postgres from "postgres";

type Sample = { operation: string; ms: number };

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required");
const url = new URL(connectionString);
if (!['localhost', '127.0.0.1', '::1'].includes(url.hostname)) {
  throw new Error(`Refusing to benchmark non-local database host: ${url.hostname}`);
}

const sql = postgres(connectionString, { max: 8, prepare: false });
const runs = Number(process.env.BENCH_RUNS || 200);

async function firstIds() {
  const [row] = await sql<{ trip_id: string; day_id: string }[]>`
    SELECT t.id AS trip_id, d.id AS day_id
    FROM trips t
    JOIN itinerary_days d ON d.trip_id = t.id
    ORDER BY t.created_at, d.day_number
    LIMIT 1
  `;
  if (!row) throw new Error("Seed data is missing; expected at least one trip and day");
  return row;
}

async function measure(operation: string, work: () => Promise<unknown>): Promise<Sample[]> {
  const samples: Sample[] = [];
  for (let index = 0; index < runs; index += 1) {
    const started = performance.now();
    await work();
    samples.push({ operation, ms: performance.now() - started });
  }
  return samples;
}

function percentile(values: number[], value: number) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * value) - 1)] || 0;
}

const ids = await firstIds();
const samples = [
  ...(await measure("get-itinerary", async () => {
    await sql`
      SELECT d.id AS day_id, d.day_number, d.date, d.location,
             a.id AS activity_id, a.title, a.start_time, a.end_time,
             a.sort_order
      FROM itinerary_days d
      LEFT JOIN activities a
        ON a.day_id = d.id AND a.archived = false
      WHERE d.trip_id = ${ids.trip_id}
      ORDER BY d.day_number, a.sort_order
    `;
  })),
  ...(await measure("overlap", async () => {
    await sql`
      SELECT id, title
      FROM activities
      WHERE trip_id = ${ids.trip_id}
        AND day_id = ${ids.day_id}
        AND archived = false
        AND start_time < '12:00'
        AND '11:00' < end_time
      LIMIT 1
    `;
  })),
  ...(await measure("version", async () => {
    await sql`SELECT itinerary_version FROM trips WHERE id = ${ids.trip_id}`;
  })),
  ...(await measure("create-update-delete-rollback", async () => {
    await sql.begin(async (tx) => {
      const [activity] = await tx`
        INSERT INTO activities (trip_id, day_id, type, title, start_time, end_time)
        VALUES (${ids.trip_id}, ${ids.day_id}, 'CUSTOM', 'benchmark', '11:00', '11:30')
        RETURNING id
      `;
      await tx`UPDATE activities SET status = 'done' WHERE id = ${activity.id}`;
      await tx`DELETE FROM activities WHERE id = ${activity.id}`;
      throw new Error("ROLLBACK_BENCHMARK_TRANSACTION");
    }).catch((error) => {
      if (!(error instanceof Error) || error.message !== "ROLLBACK_BENCHMARK_TRANSACTION") throw error;
    });
  })),
];

const summary = Object.entries(Object.groupBy(samples, (sample) => sample.operation)).map(([operation, rows]) => ({
  operation,
  runs: rows?.length || 0,
  p50Ms: Number(percentile((rows || []).map((row) => row.ms), 0.5).toFixed(2)),
  p95Ms: Number(percentile((rows || []).map((row) => row.ms), 0.95).toFixed(2)),
}));
console.log(JSON.stringify({ database: "local", runs, summary }, null, 2));
await sql.end();
