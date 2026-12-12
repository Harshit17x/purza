# scripts/

| Command (from the repo root) | What                                                                                                    |
| ---------------------------- | ------------------------------------------------------------------------------------------------------- |
| `pnpm db:seed`               | Idempotent upsert of clusters, the parts catalogue, 40 demo orgs, demo machines, inventory and requests |
| `pnpm test:golden`           | Runs the normaliser on `data/golden/normalise.csv` and prints an accuracy table                         |

The database URL comes from `SUPABASE_DB_URL` (default: the local `supabase db start` instance).
