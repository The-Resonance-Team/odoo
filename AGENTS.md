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

This is a Bun-native repo (`packageManager: bun@1.4.6-canary.1`): use `bun install`, `bun fmt`, `bun lint`, and `bun check`. Turborepo runs the workspace tasks. CI installs the exact first-party build `1.4.6-canary.1+618c2546e` with `bash .github/scripts/install-pinned-bun.sh`; it verifies the pinned asset id, archive digest, binary digest, and full `bun --revision` before use.

Pre-commit runs `lint-staged` (lint-fix only) → `bun fmt --staged` → `bun run lint` → `bun run lint:boundaries` → `bun check`. The full test suite stays in CI.

## Packages

Packages are deep modules: see [packages/README.md](./packages/README.md) before adding or importing one. If a boundary case has no clean solution, ask the user instead of bypassing the rule.
