# .kiro

Agents and workflows for the pkg-db schema rewrite. Run everything from the schema-rewrite worktree.

- `agents/*.json` follow the Kiro agent config shape (`name`, `description`, `prompt` as a `file://` path, `tools`, `allowedTools`, `toolsSettings`, `resources`). Prompts sit next to them as `.md`.
  - `odoo-addon-scanner`: read-only scan and coverage diff of one addon (uses `scripts/scan-odoo-addons.py`).
  - `schema-slice-rewriter`: applies the per-slice PG19 rewrite checklist.
  - `ticket-implementer`: implements one issue as stacked PRs (domain split, gate, review, CI watch); never merges.
  - `schema-reviewer`: runs `scripts/pkg-db-gate.sh`, checks migrations 1..29 and DIFF.md, writes a verdict JSON.
- `workflows/*.json`: no workflow definition format exists in this repo or in `~/.kiro`, so these files use a minimal shape of our own: `inputs`, ordered `steps` (`type` is `shell` or `agent`; `forEach`/`as` iterates a list; `${...}` references inputs and earlier step outputs), and an optional `loop` with `maxIterations`. Treat them as an orchestration spec for the caller; Kiro does not execute them natively.
  - `schema-scan`: scanner per addon in dependency order, then aggregate.
  - `schema-slice-rewrite`: rewriter then reviewer, at most 2 iterations.
  - `ticket-port`: one issue number: preflight (labels, blockers ported) → PR split plan → implement → `semantic_reviewer` (max 2) → push, stacked PRs `Refs #N`, `gh pr checks --watch` → comment, tick epic #64.

Ticket driver: `scripts/ticket-driver.sh` (`init`, `status`, `check <N>`, `record <N> <pr>... --tip <branch>`) keeps local state in `.agents/tasks/ticket-driver/state.json` (gitignored, never committed). It handles one ticket and stops; the next ticket needs the user's go-ahead. Green is read from the plain `gh pr checks <n>` rows (gh 2.45 has no `--json`; `Devin Review` ignored, no checks = not green; gh errors are shown, not hidden). Ported means the issue has PR(s) in the stack with green CI; closure is not required.

Gate: `bash scripts/pkg-db-gate.sh` (needs docker and `postgres:19`; mirrors CI through `packages/pkg-db/scripts/isolated-schema-gate.sh`).
