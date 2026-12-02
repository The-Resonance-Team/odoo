# Canary CI exception proposal and remaining blockers

Status: **draft for human approval**. No team rule has been patched, no
`rules:write` approval is claimed, and no production behavior is changed by
this document.

Date: 30 Nov 2026.

## Why this proposal exists

The repository selected Bun 1.4.6 canary for CI. The exact first-party release
asset previously used by CI (`806649343`) began returning HTTP 404, so an
exact-asset installer cannot bootstrap a fresh runner. The user decided in the
migration work that CI should instead use
`oven-sh/setup-bun` with `bun-version: canary`, accepting that the channel
is floating.

Mandatory team rule `github-actions` #1 prescribes
`bun-version-file: package.json` as the default. The user decision overrides
that rule for this task, but the conflict needs an explicit, reviewable rule
amendment rather than an unrecorded exception.

## Proposed rule patch

Target:

- Rule ID: `rule:github-actions:one-ciyml-entry-point-for-th`
- Catalog path: `rules/github-actions.md`
- Rule: #1, **One `ci.yml` entry point for the happy path**
- Scope: replace rule #1 only; leave supply-chain, Dependabot and general
  rules unchanged.

Replace rule #1 with:

```markdown
1. **One `ci.yml` entry point for the happy path** — Run lint, typecheck, test, and build from a single top-level `ci.yml` triggered on `push` (`main`) and `pull_request` (`main`), provisioned via `pnpm/setup@v2` (`runtime: node@26`, `install: false`, `cache: false` → `pnpm install --frozen-lockfile --ignore-scripts`) or full-SHA-pinned `oven-sh/setup-bun` with a trailing version comment in Bun-native repos. Use `bun-version-file: package.json` by default so the Bun version comes from `packageManager`/`devEngines`, never a hand-typed tag. Exception: when the exact first-party Bun release asset is unavailable (for example, HTTP 404) and the user explicitly approves the floating-channel tradeoff, CI may use `bun-version: canary` with the same full-SHA action pin; record that approval and the failed asset lookup in `AGENTS.md` or `docs/diff/open-points.md`. CI must log `bun --version` and `bun --revision`, require both commands to succeed with non-empty output, and fail the job on any setup or verification error; rerun all verification gates whenever the canary channel changes.
```

Approval gate: a human must approve this catalog amendment through the team
rules process. An authorized actor with `rules:write` must submit and apply
it. The in-task user decision supports the rationale but is not a team-rule
patch approval.

## Remaining work ledger

The following items are **not** completed by this PR. They are recorded so
they are not silently dropped.

| Area | Current status | Blocker / next decision |
| ---- | -------------- | ----------------------- |
| Team rule for canary | Draft proposal above | Human approval and `rules:write` |
| PR #31 CI after trusted TMPDIR fix | Fix committed as `553fd9a` and pushed | Confirm the post-fix GitHub Actions run is green before merge |
| M1 migration core | Partial: synthetic owner/checkpoint tracer exists | Production importer, executor/parent crash recovery, full source verification |
| M2 analytic structures | Partial: plan/account/child and base currency/partner identity tracers | Company/partner cycle, full hierarchy, distributions, applicability, Odoo oracle parity |
| Company mapping | Blocked | Needs jointly owned partner/company/currency strategy with real generated IDs; no null or placeholder identities |
| M3 access and credentials | Not implemented | Convert or deny rules; no converted rule grants by default |
| M4 files/config/custom addons | Not implemented | Explicit disposition per capability; resumable stages |
| M5 integrations/Enterprise | Typed REST and Next.js BFF selected; RPC/OWL/QWeb deferred | Adapter or tested client per live dependency; Enterprise inventory |
| M6 accounting/tax | Blocked | D2 rule-owner approval and defined tax boundary |
| M7 cutover rehearsal | Blocked | Rewrite readiness, approved cutover, verified backup/restore, source/target validation, write freeze |
| Canary runtime reproducibility | Tradeoff accepted | Floating channel can change CI runtime without a repo commit; rerun gates on channel changes |

## Safety notes

- No real Odoo database, snapshot, credential or customer data is used here.
- The synthetic tracers already merged in PR #31 write only to newly owned,
  network-isolated disposable fixtures under the stated current-user/local-Docker
  trust boundary.
- A stored row, passing catalog check, or successful fixture script is not
  evidence of business parity or cutover readiness.
