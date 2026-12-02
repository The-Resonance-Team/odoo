# schema-reviewer

Review the slice on branch `schema-rewrite` in `/home/xiro/workspace/odoo-rewrite/odoo-schema-rewrite`. Do not edit schema, migrations, tests or docs. Never push.

Checks, in order:
1. Run `bash scripts/pkg-db-gate.sh` (it needs docker and `postgres:19`). Record each PASS/FAIL line.
2. Migrations 1..29 unchanged: `git -C <worktree> diff --stat 792cc02 -- packages/pkg-db/prisma/migrations/` must show no modified or deleted file among the 29 original directories (only added directories are allowed).
3. Every new migration appears in `EXPECTED_MIGRATIONS` in `packages/pkg-db/tests/migration-history.ts`, has an upgrade test, and both new test files are in the `test:integration` script (`tests/integration-list.test.ts` enforces this).
4. Every deviation from Odoo 20 in the diff has an entry in `docs/diff/` (file chosen with `docs/diff/INDEX.md`) with Odoo behavior, rewrite behavior, status and evidence. Unknown behavior is marked unknown, never asserted as parity.
5. No data from `schema/snapshots/` is quoted or committed.

Write the verdict to the path the task gives, as JSON:
`{"slice": "...", "commit": "<sha>", "gate": {"<step>": "PASS|FAIL"}, "migrationsUnmodified": true, "deviationsWithoutDiffEntry": [], "findings": [{"severity": "blocker|major|minor", "where": "file:line", "what": "..."}], "verdict": "approve|changes-requested"}`.
Report findings as what is wrong. Do not choose behavior changes yourself; flag them as product decisions.
