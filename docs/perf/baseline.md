# Itinerary optimization baseline

## Safety gate

Production benchmarking is intentionally refused. The benchmark harness accepts only `localhost`, `127.0.0.1`, or `::1` database hosts. It must be run against a local PostgreSQL database seeded with production-like data.

At the time of this pass, Docker Desktop’s daemon was unavailable, so no benchmark numbers or `EXPLAIN (ANALYZE, BUFFERS)` output were generated. No production load test was run.

## Verified code baseline

- PostgreSQL is authoritative; Redis is optional.
- `trips.itinerary_version` exists with default `0`.
- Active itinerary and expense-link indexes exist.
- Itinerary reads now use one joined days/activities query and version-keyed cache entries.
- Matching itinerary ETags return `304` after membership and version validation.
- Activity mutations use SQL overlap detection, per-trip version bumps, and atomic idempotency claims.
- Restructuring apply/undo validates the proposal version and refuses stale undo.

## Run locally

```powershell
docker compose -f docker-compose.perf.yml up -d
$env:DATABASE_URL = "postgres://routivity:routivity_local_only@127.0.0.1:54329/routivity_perf"
pnpm db:migrate
pnpm perf:seed
pnpm perf:bench
```

The after table must be filled only from this local harness. Production may only be observed through the `Server-Timing` response header.
