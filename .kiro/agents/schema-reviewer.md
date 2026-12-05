# schema-reviewer

Review the slice in the worktree supplied by the task. Verify its branch and base commit before reviewing. Do not edit schema, migrations, tests or docs. Never push.

Checks, in order:
1. Run `bash scripts/pkg-db-gate.sh` (it needs docker and `postgres:19`). Record each PASS/FAIL line.
2. Compare `packages/pkg-db/prisma/migrations/` with the base commit supplied by the task. Existing migration files must remain unchanged; new migrations use the `t<NN>_<addon>__<name>` format and appear in the tiered migration history.
3. Every new migration appears in `EXPECTED_MIGRATIONS` in `packages/pkg-db/tests/migration-history.ts`, has an upgrade test, and both new test files are in the `test:integration` script (`tests/integration-list.test.ts` enforces this).
4. Every deviation from Odoo 20 has a row in the relevant focused `docs/diff/*.md` ledger with source behavior, rewrite behavior, status and evidence. `docs/diff/INDEX.md` is navigation only. Mark unknown behavior unknown; never assert parity without evidence.
5. No data from `schema/snapshots/` is quoted or committed.

Write the verdict to the path the task gives, as JSON:
`{"slice": "...", "commit": "<sha>", "gate": {"<step>": "PASS|FAIL"}, "migrationsUnmodified": true, "deviationsWithoutDiffEntry": [], "findings": [{"severity": "blocker|major|minor", "where": "file:line", "what": "..."}], "verdict": "approve|changes-requested"}`.
Report findings as what is wrong. Do not choose behavior changes yourself; flag them as product decisions.
