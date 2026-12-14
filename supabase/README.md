# supabase/

Local Postgres 17 with PostGIS, pg_trgm and pgvector, run by the Supabase CLI (a dev dependency).

| Command           | What                                                                        |
| ----------------- | --------------------------------------------------------------------------- |
| `pnpm db:start`   | Start local Postgres only (needs Docker); applies migrations on first start |
| `pnpm db:migrate` | Apply pending migrations                                                    |
| `pnpm db:reset`   | Drop, re-apply all migrations, then `pnpm db:seed`                          |
| `pnpm db:seed`    | Idempotent seed (see `scripts/seed/`)                                       |
| `pnpm test:db`    | Schema, RLS, masking and API-route tests against the local DB               |
| `pnpm db:stop`    | Stop the containers                                                         |

## Migrations

1. `…0100_extensions_enums.sql`: extensions; enums mirror `@purza/shared` (a test checks they match).
2. `…0200_tables.sql`: clusters, orgs, users, parts, part_aliases, part_xref, machine models and machines,
   inventory, requests, request_candidates, offers, fulfilments, trust_events, kpi_events.
3. `…0300_views_rls.sql`: RLS on every table; `v_orgs_masked` (anon-readable, no identity) and
   `v_offers_masked` (server-only; names appear only on the accepted offer).
4. `…0100_llm_cache.sql`: cached answers from the optional AI readers.
5. `…0200_live_loop.sql`: ring progress, scenario clock, `messages`, `events`, `sim_inbox`.
6. `…0300_channel_links.sql`: which Telegram chat belongs to which org; handled update ids.
7. `…0400_ingests.sql`: stock-import previews.

Rules the schema enforces: low-confidence inventory cannot be published unreviewed; at most one accepted
offer per request; an alias key maps to exactly one part; `parsed` is null only while parsing.
