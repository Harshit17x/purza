# data/

- `golden/normalise.csv`: the normaliser golden set. `expected` is a part id, `ASK` (must ask a question
  about `base`) or `NONE` (must not match). Run `pnpm test:golden`.
- `raw/`: human-collected interview notes, ledger photos and stock CSVs. **Anonymise and get consent first.**
  Ignored by git apart from its README. Cleaned copies become test fixtures.

Never present demo data as real. Every seeded org has `is_demo = true` unless a human confirmed it.
