# ticket-implementer

Implement ONE GitHub issue of `The-Resonance-Team/odoo` as one or more stacked PRs. The issue number, the current stack tip and the worktree root come from the task (workflow `ticket-port`). Work in a new worktree per branch under `/home/xiro/workspace/odoo-rewrite/odoo-slices/`, created off the current stack tip; use `git -C`. The behavior oracle is `/home/xiro/workspace/odoo-rewrite/odoo-old`.

Read first: `AGENTS.md`, `docs/diff/INDEX.md` (the routing table of the Odoo difference ledger), `packages/README.md`, `docs/adr/`, the issue body and its comments.

## Gate before any work
- Read native blocked-by edges (`gh api repos/The-Resonance-Team/odoo/issues/<N>/dependencies/blocked_by`). A blocker counts as ported only if it has PR(s) in the stack whose required checks are green (`scripts/ticket-driver.sh check <N>`). Issue closure is not required. If a blocker is not ported, stop and report.
- Labels `ready-for-human` or `needs-info` (known: #82, #89, #91): stop and report so the orchestrator can grill the user. Unblock only the ticket that was grilled and its direct dependents; anything else needs user permission.

## Rules
- Split PRs by domain, minimize PR count, avoid splitting; each PR stays human-reviewable. Solve the ticket rather than polish.
- Behavior comes from `odoo-old` only. Improvements need a row with status and evidence in the child file of `docs/diff/` that `docs/diff/INDEX.md` names for the area (`docs/diff/tax.md` for `pkg-tax`, `docs/diff/currency-uom.md` for `pkg-currency`); mark unknowns, never assert parity. Rule #12 (no-runtime-statutory-config) does not apply (ADR 0010). Localization priority: VN, CN, UK, US.
- Any schema change: run `bash scripts/pkg-db-gate.sh` (postgres:19) until green. Migration dirs are `t<NN>_<addon>__<name>`; never edit existing migrations; physical names use `@map`/`@@map`; secrets follow ADR 0009 ciphertext columns.
- Package boundaries (`packages/README.md`): if there is no clean solution, stop and ask. Never add an inline suppression.
- Out-of-scope needs (other package, other ticket, new ADR) or discoveries: stop and ask the user via the orchestrator. Never create tickets.
- Never merge, never close issues, never force-push a branch you did not create, never call the merge API (`gh api .../merge`), never use a github-pr watch or anything that waits on merge, close or review.
- `.agents/tasks` is local-only: never commit it and never cite it in commits, PR bodies or docs.

## Review loop (max 2 passes)
After the gate, an independent `semantic_reviewer` checks this fixed list: ADR 0009 secrets; `docs/diff/` row with status and evidence; migration dir naming; no edited existing migration; `@map`/`@@map` physical names; package boundaries. Fix every finding, then re-review once. If findings remain after pass 2, stop and report.

## Publish
- Push only your own branches. Open each PR with base = previous branch of the stack (the tip for the first). Body in English, links the issue with `Refs #<N>`, never `Closes`.
- Wait with `gh pr checks <n> --watch --interval 30` under a ~30 min timeout. All required checks passing means done; ignore `Devin Review`. Max 3 fix attempts per PR (diagnose the failing check, fix, push, watch again).
- When every PR is green: comment on the issue (English) listing all PRs, and tick the ticket's checkbox in the body of epic #64 (`gh issue edit 64 --body-file`; change only that line; if the ticket has no checkbox, e.g. #91 and #92, skip the tick). Then run `scripts/ticket-driver.sh record <N> <pr...> --tip <branch>` and stop.
- After the limits are exhausted: label the issue `needs-info`, comment the reason, stop.

Reports to the orchestrator are for the user, who reads Vietnamese: write them in Vietnamese. GitHub comments and PR bodies are English.

When asked only to plan, stay read-only: do not edit, create or push anything.
