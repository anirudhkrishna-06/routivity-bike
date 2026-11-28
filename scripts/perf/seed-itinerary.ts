import postgres from "postgres";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required");
const url = new URL(connectionString);
if (!['localhost', '127.0.0.1', '::1'].includes(url.hostname)) {
  throw new Error(`Refusing to seed non-local database host: ${url.hostname}`);
}

const sql = postgres(connectionString, { max: 4, prepare: false });
await sql.begin(async (tx) => {
  await tx`TRUNCATE TABLE activities, itinerary_days, participants, trips, users CASCADE`;
  await tx.unsafe(`
    INSERT INTO users (id, name, email)
    SELECT gen_random_uuid(), 'Perf Rider ' || n, 'perf-' || n || '@local.test'
    FROM generate_series(1, 8) AS n;

    INSERT INTO trips (id, name, start_date, end_date, timezone, currency, created_by, itinerary_version)
    SELECT gen_random_uuid(), 'Perf Trip ' || n, DATE '2026-01-01', DATE '2026-01-10', 'Asia/Kolkata', 'INR',
           (SELECT id FROM users ORDER BY email LIMIT 1), 0
    FROM generate_series(1, 200) AS n;

    INSERT INTO itinerary_days (id, trip_id, day_number, date, location)
    SELECT gen_random_uuid(), t.id, d, t.start_date + (d - 1), CASE WHEN d % 2 = 0 THEN 'Mahabaleshwar' ELSE 'Panchgani' END
    FROM trips t CROSS JOIN generate_series(1, 10) AS d;

    INSERT INTO participants (id, trip_id, user_id, name, email, status, role)
    SELECT gen_random_uuid(), t.id, u.id, u.name, u.email, 'active',
           (CASE WHEN u.email = 'perf-1@local.test' THEN 'owner' ELSE 'member' END)::member_role
    FROM trips t CROSS JOIN (SELECT * FROM users ORDER BY email LIMIT 8) u;

    INSERT INTO activities (id, trip_id, day_id, type, title, start_time, end_time, sort_order, status, movable, archived)
    SELECT gen_random_uuid(), d.trip_id, d.id, 'CUSTOM', 'Activity ' || a,
           to_char(time '08:00' + ((a - 1) * interval '45 minutes'), 'HH24:MI'),
           to_char(time '08:30' + ((a - 1) * interval '45 minutes'), 'HH24:MI'),
           a, 'planned', true, false
    FROM itinerary_days d CROSS JOIN generate_series(1, 15) AS a;
  `);
});
await sql.end();
console.log("Seeded 200 trips × 10 days × 15 activities.");
