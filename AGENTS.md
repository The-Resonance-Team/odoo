## Agent skills

### Issue tracker

Issues are tracked in this repo's GitHub Issues (`The-Resonance-Team/odoo`) via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical triage labels are used as-is (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

`GLOSSARY-MAP.md` links the project and database glossaries. System-wide
decisions remain in `docs/adr/`. See `docs/agents/domain.md`.

### Database docs

Start with `packages/pkg-db/docs/README.md` for schema maps and reference profiles.

### Odoo compatibility

Before changing behavior, schema, APIs, or integrations, read `docs/diff/INDEX.md` and the child file for the area (`docs/diff/tax.md` for `pkg-tax`, `docs/diff/currency-uom.md` for `pkg-currency` and `addon-uom`; the index lists the rest). Record each verified or intentional difference from Odoo 20 in the same change, in that child file, with its status and evidence. Mark unknown behavior instead of asserting parity. `docs/DIFF.md` is only a stub for old links.

## Toolchain

This is a Bun-native repo (`packageManager: bun@1.4.6-canary.1`): use `bun install`, `bun fmt`, `bun lint`, and `bun check`. Turborepo runs the workspace tasks. CI installs the canary channel via `setup-bun`'s `bun-version: canary`.

Pre-commit runs `lint-staged` (lint-fix only) → `bun fmt --staged` → `bun run lint` → `bun run lint:boundaries` → `bun check`. The full test suite stays in CI.

## Packages

Packages are deep modules: see [packages/README.md](./packages/README.md) before adding or importing one. If a boundary case has no clean solution, ask the user instead of bypassing the rule.
