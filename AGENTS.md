## Agent skills

### Issue tracker

Issues are tracked in this repo's GitHub Issues (`The-Resonance-Team/odoo`) via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical triage labels are used as-is (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Migration to the new Odoo era

For any rewrite/migration slice, data migration, or cutover, read
`.agents/skills/migrate-to-new-odoo-era/SKILL.md` before changing behavior,
schema, APIs, or integrations. It routes script validation and authoring,
analytic representation, identity and access, and execution safety. Update that
skill and `docs/DIFF.md` in the same PR as each migration-relevant change.

### Domain docs

`GLOSSARY-MAP.md` links the project and database glossaries. System-wide
decisions remain in `docs/adr/`. See `docs/agents/domain.md`.

### Database docs

Start with `packages/pkg-db/docs/README.md` for schema maps and reference profiles.

### Odoo compatibility

Before changing behavior, schema, APIs, or integrations, read `docs/DIFF.md`. Record each verified or intentional difference from Odoo 20 in the same change, with its status and evidence. Mark unknown behavior instead of asserting parity.

## Toolchain

This is a Bun-native repo (`packageManager: bun@1.4.6-canary.1`): use `bun install`, `bun fmt`, `bun lint`, and `bun check`. Turborepo runs the workspace tasks. Both CI workflows install Bun with the SHA-pinned `oven-sh/setup-bun@0c5077e51419868618aeaa5fe8019c62421857d6 # v2` action and `bun-version: canary`; that explicit action input governs CI, not `packageManager`. The canary channel is floating: a future upstream release changes the CI runtime without this repo's approval. The retired exact-asset installer and the team version-file guidance conflict is recorded in `docs/DIFF.md`.

Pre-commit runs `lint-staged` (lint-fix only) → `bun fmt --staged` → `bun run lint` → `bun run lint:boundaries` → `bun check`. The full test suite stays in CI.

## Packages

Packages are deep modules: see [packages/README.md](./packages/README.md) before adding or importing one. If a boundary case has no clean solution, ask the user instead of bypassing the rule.
