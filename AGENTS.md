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

Before changing behavior, schema, APIs, or integrations, read the [Odoo compatibility ledger](docs/diff/INDEX.md). Record each verified or intentional difference from Odoo 20 in the same change, with its status and evidence. Mark unknown behavior instead of asserting parity.

## Toolchain

This is a Bun-native repo (`packageManager: bun@1.4.6-canary.1`): use `bun install`, `bun fmt`, `bun lint`, and `bun check`. Turborepo runs the workspace tasks. CI installs the canary channel via `setup-bun`'s `bun-version: canary`.

Pre-commit runs `lint-staged` (lint-fix only) → `bun fmt --staged` → `bun run lint` → `bun run lint:boundaries` → `bun check`. The full test suite stays in CI.

### Relative import specifiers

Relative import specifiers carry no file extension: write `./errors`, never `./errors.js`.
`apps/api` compiles with `module: Preserve` and `moduleResolution: bundler`, and bundler
resolution is what permits extensionless specifiers; do not switch either option, and do not
add a loader or bundler workaround, to make a specifier resolve.

Two consequences are easy to get wrong. Both were verified on this machine, not assumed:

- `bun run build` emits through SWC, and SWC rewrites every relative specifier in `dist` back
  to a `.js` extension. That is the build tool's output, not a source violation. Never satisfy
  this rule by editing `dist`, and never re-add `.js` to source to match it.
- The built app runs under Bun only. The `@odoo/pkg-*` workspace packages resolve to TypeScript
  source (`packages/pkg-db/src/index.ts`), which Node cannot import, so `node dist/main.js`
  fails with `ERR_MODULE_NOT_FOUND` naming `packages/pkg-db/src/client` imported from
  `packages/pkg-db/src/index.ts`. `start` is `bun src/main.ts` and `start:prod` is
  `bun dist/main.js`; nothing may run `dist` under Node.

The one exception is a real file path rather than a relative specifier, such as
`import.meta.resolve('prisma/build/index.js')` in `packages/pkg-db/migration/fixture-docker.ts`.
Keep those.

## Packages

Packages are deep modules: see [packages/README.md](./packages/README.md) before adding or importing one. If a boundary case has no clean solution, ask the user instead of bypassing the rule.

Root scripts are canonical for the workspace: `bun fmt` / `bun run format:check`, `bun run lint`, `bun run check`, `bun run test`, `bun run test:integration`. Do not add per-package `format`/`format:check`/`lint` scripts.
Keep per-package scripts only when required by Turbo/tooling or package-specific: `check` (`bun check`), `test`, `build` (only if needed), and unique scripts such as `test:integration`/`generate`/app `dev`/`start`. Use glob patterns for integration tests (e.g. `bun test --check ./tests/*.integration.ts`), not explicit file lists. New packages start minimal: `check` + `test` (+ `build` only if needed).
