## Agent skills

### Issue tracker

Issues are tracked in this repo's GitHub Issues (`The-Resonance-Team/odoo`) via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical triage labels are used as-is (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Client migration skills (`skills/`)

Distributable client/operator skills live under `<root>/skills/` (with multi-agent
plugin manifests in `plugin.json`, `.claude-plugin/`, and `.cursor-plugin/`).
Keep them strictly self-contained with zero references to internal repository
files, PRs, or CI history, because users install them on client devices without
cloning this repository. Internal slice tracking belongs in `docs/DIFF.md` and
`docs/ANALYTIC-MIGRATION-PLAN.md`; update `skills/migrate-to-new-odoo-era/` only
when client-facing migration contracts or safety rules change.

### Domain docs

`GLOSSARY-MAP.md` links the project and database glossaries. System-wide
decisions remain in `docs/adr/`. See `docs/agents/domain.md`.

### Database docs

Start with `packages/pkg-db/docs/README.md` for schema maps and reference profiles.

### Odoo compatibility

Before changing behavior, schema, APIs, or integrations, read `docs/diff/INDEX.md` and the child file for the area (`docs/diff/tax.md` for `pkg-tax`, `docs/diff/currency-uom.md` for `pkg-currency` and `addon-uom`; the index lists the rest). Record each verified or intentional difference from Odoo 20 in the same change, in that child file, with its status and evidence. Mark unknown behavior instead of asserting parity. `docs/DIFF.md` is only a stub for old links.

## Toolchain

This is a Bun-native repo (`packageManager: bun@1.4.6-canary.1`): use `bun install`, `bun fmt`, `bun lint`, and `bun check`. Turborepo runs the workspace tasks. Both CI workflows install Bun with the SHA-pinned `oven-sh/setup-bun@0c5077e51419868618aeaa5fe8019c62421857d6 # v2` action and `bun-version: canary`; that explicit action input governs CI, not `packageManager`. The canary channel is floating: a future upstream release changes the CI runtime without this repo's approval. The retired exact-asset installer and the team version-file guidance conflict is recorded in `docs/DIFF.md`.

Pre-commit runs `lint-staged` (lint-fix only) → `bun fmt --staged` → `bun run lint` → `bun run lint:boundaries` → `bun check`. The full test suite stays in CI.

Pre-commit runs `lint-staged` (lint-fix only) → `bun fmt --staged` → `bun run lint` → `bun run lint:boundaries` → `bun check`. The full test suite stays in CI.

Pre-commit runs `lint-staged` (lint-fix only) → `bun fmt --staged` → `bun run lint` → `bun run lint:boundaries` → `bun check`. The full test suite stays in CI.

Pre-commit runs `lint-staged` (lint-fix only) → `bun fmt --staged` → `bun run lint` → `bun run lint:boundaries` → `bun check`. The full test suite stays in CI.

## Packages

Packages are deep modules: see [packages/README.md](./packages/README.md) before adding or importing one. If a boundary case has no clean solution, ask the user instead of bypassing the rule.
