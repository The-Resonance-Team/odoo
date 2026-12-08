# NestJS audit of `apps/api`

Documentation-only slice (#177): this file records the current layout, the target
layout, and an ordered refactor plan. **No application code changes here.**

- Date: 2026-12-08
- Branch: `xirothedev/nestjs-conventions`
- Sources: the official documentation at https://docs.nestjs.com (read as
  markdown, cited by path), the Nest CLI 12.0.15 generators run with
  `bun x nest generate <schematic> demo --dry-run` in `apps/api`, the installed
  packages in `apps/api/package.json`, and a full read of `apps/api/src`.
- Companion: the Context7 NestJS skill (loaded on demand from the context7 MCP
  server) holds the rules; this audit holds the inventory and the plan.
- Status (2026-12-08): slices 1-4 are applied on `refactor/api-nestjs`; slices 5-6 remain
  open. The path tables below describe the layout as audited, before the moves.

## Summary

`apps/api/src` has **69 files**: 43 keep, 23 move, 3 rename.

What exists today:

- 1 root module (`AppModule`) and 9 feature modules
  (`analytic-read`, `partner-read`, `product-read`, `sale-flow-read`,
  `tax-document-compute`, `tax-document-date`, `tax-option-policy`,
  `tax-rate-version`, `health`). Only `HealthModule` is imported by
  `AppModule`; the other eight are intentionally unwired until they get a
  trusted, authorized seam.
- 1 controller (`HealthController`), 8 services and 1 Terminus health indicator.
- 8 unit specs (`*.spec.ts`) and 8 disposable-Postgres integration tests
  (`*.integration.ts`), with 7 test harnesses and 1 SQL seed.
- 0 DTO classes, 0 class-validator decorators, 0 custom guards, 0 interceptors,
  0 custom pipes, 0 exception filters, 0 middleware, 0 lifecycle hooks.

Main gaps against the Nest conventions:

1. Shared root helpers (`clock.ts`, `read-input.ts`, `translated-text.ts`) and
   `env.schema.ts` sit flat at `src/` instead of in a shared/config folder.
2. Test support is ad hoc: `.test-support.ts`, `.test-fixtures.ts`,
   `.integration.ts` and `.seed.ts` are mixed into feature folders, and
   DB-backed tests live next to production code.
3. `tax-rate-version.service.ts` exports `TaxRateVersionSplitService`: the file
   name does not match the class, contrary to the CLI's naming.
4. `ValidationPipe` (class-validator/class-transformer) is configured globally
   but there is no DTO anywhere; validation is hand-written in services and
   env config uses Zod.
5. Errors are plain `Error` subclasses with codes; none is an `HttpException`
   and no filter maps them, which is fine while there are no routes but must
   be resolved with the first route.
6. Swagger is bootstrapped and its CLI plugin is configured for `.dto.ts` and
   `.controller.ts`, but no DTO or decorated controller exists yet.

## Gap table

Every file under `apps/api/src` appears exactly once. Paths are relative to the
repository root. Target `apps/api/test/...` means the file leaves `src`.

Decision key: **keep** = path and name unchanged; **move** = new folder;
**rename** = same folder, new name; **move+rename** = both.

### src root

| Current path | Role | Target path | Decision |
| --- | --- | --- | --- |
| `apps/api/src/app.module.ts` | Root module (composition root) | same | keep |
| `apps/api/src/app.module.spec.ts` | `AppModule`/Observe options unit spec | same | keep |
| `apps/api/src/main.ts` | Bootstrap: adapter, CSRF, pipes, Swagger, listen | same | keep |
| `apps/api/src/clock.ts` | Shared clock helper (`todayUtc`) | `apps/api/src/common/clock.ts` | move |
| `apps/api/src/read-input.ts` | Shared read-input validation | `apps/api/src/common/read-input.ts` | move |
| `apps/api/src/read-input.spec.ts` | Unit spec for `read-input` | `apps/api/src/common/read-input.spec.ts` | move |
| `apps/api/src/translated-text.ts` | Shared Odoo translated-text resolver | `apps/api/src/common/translated-text.ts` | move |
| `apps/api/src/translated-text.spec.ts` | Unit spec for `translated-text` | `apps/api/src/common/translated-text.spec.ts` | move |
| `apps/api/src/env.schema.ts` | Zod environment schema | `apps/api/src/config/env.schema.ts` | move |
| `apps/api/src/env.schema.spec.ts` | Unit spec for the env schema | `apps/api/src/config/env.schema.spec.ts` | move |

### health, mail, storage

| Current path | Role | Target path | Decision |
| --- | --- | --- | --- |
| `apps/api/src/health/health.module.ts` | Health feature module | same | keep |
| `apps/api/src/health/health.controller.ts` | The app's only controller (`/health/live`, `/health/ready`) | same | keep |
| `apps/api/src/health/database.health.ts` | Custom Terminus indicator (`DatabaseHealthIndicator`) | same | keep |
| `apps/api/src/mail/mail.config.ts` | `MailModule` options factory | same | keep |
| `apps/api/src/storage/storage.config.ts` | `StorageModule` options factory | same | keep |

### analytic-read

| Current path | Role | Target path | Decision |
| --- | --- | --- | --- |
| `apps/api/src/analytic-read/analytic-read.module.ts` | Feature module (unwired) | same | keep |
| `apps/api/src/analytic-read/analytic-read.service.ts` | Read service | same | keep |
| `apps/api/src/analytic-read/analytic-read.types.ts` | Domain input/result types | same | keep |
| `apps/api/src/analytic-read/analytic-read.integration.ts` | DB integration test | `apps/api/test/analytic-read/analytic-read.integration.ts` | move |
| `apps/api/src/analytic-read/analytic-read.test-support.ts` | Disposable-Postgres harness | `apps/api/test/analytic-read/analytic-read.harness.ts` | move+rename |

### partner-read

| Current path | Role | Target path | Decision |
| --- | --- | --- | --- |
| `apps/api/src/partner-read/partner-read.module.ts` | Feature module (unwired) | same | keep |
| `apps/api/src/partner-read/partner-read.service.ts` | Read service | same | keep |
| `apps/api/src/partner-read/partner-read.types.ts` | Domain input/result types | same | keep |
| `apps/api/src/partner-read/partner-read.integration.ts` | DB integration test | `apps/api/test/partner-read/partner-read.integration.ts` | move |
| `apps/api/src/partner-read/partner-read.test-support.ts` | Disposable-Postgres harness | `apps/api/test/partner-read/partner-read.harness.ts` | move+rename |

### product-read

| Current path | Role | Target path | Decision |
| --- | --- | --- | --- |
| `apps/api/src/product-read/product-read.module.ts` | Feature module (unwired) | same | keep |
| `apps/api/src/product-read/product-read.service.ts` | Read service | same | keep |
| `apps/api/src/product-read/product-read.types.ts` | Domain input/result types | same | keep |
| `apps/api/src/product-read/product-read.integration.ts` | DB integration test | `apps/api/test/product-read/product-read.integration.ts` | move |
| `apps/api/src/product-read/product-read.test-support.ts` | Disposable-Postgres harness | `apps/api/test/product-read/product-read.harness.ts` | move+rename |

### sale-flow-read

| Current path | Role | Target path | Decision |
| --- | --- | --- | --- |
| `apps/api/src/sale-flow-read/sale-flow-read.module.ts` | Feature module (unwired) | same | keep |
| `apps/api/src/sale-flow-read/sale-flow-read.service.ts` | Read service | same | keep |
| `apps/api/src/sale-flow-read/sale-flow-read.rows.ts` | Prisma selects and row shapes | same | keep |
| `apps/api/src/sale-flow-read/sale-flow-read.types.ts` | Domain result types | same | keep |
| `apps/api/src/sale-flow-read/sale-flow-read.integration.ts` | DB integration test | `apps/api/test/sale-flow-read/sale-flow-read.integration.ts` | move |
| `apps/api/src/sale-flow-read/sale-flow-read.seed.ts` | SQL seed for the harness | `apps/api/test/sale-flow-read/sale-flow-read.seed.ts` | move |
| `apps/api/src/sale-flow-read/sale-flow-read.test-support.ts` | Disposable-Postgres harness | `apps/api/test/sale-flow-read/sale-flow-read.harness.ts` | move+rename |

### tax-document-compute

| Current path | Role | Target path | Decision |
| --- | --- | --- | --- |
| `apps/api/src/tax-document-compute/tax-document-compute.module.ts` | Feature module (unwired) | same | keep |
| `apps/api/src/tax-document-compute/tax-document-compute.service.ts` | Materialization service | same | keep |
| `apps/api/src/tax-document-compute/tax-document-compute.service.spec.ts` | Unit spec (stubbed Prisma) | same | keep |
| `apps/api/src/tax-document-compute/tax-document-compute.documents.ts` | Document loaders through Prisma | same | keep |
| `apps/api/src/tax-document-compute/tax-document-compute.rows.ts` | Row shapes and row mappers | same | keep |
| `apps/api/src/tax-document-compute/tax-document-compute.types.ts` | Domain request/result types | same | keep |
| `apps/api/src/tax-document-compute/tax-document-compute.errors.ts` | Error family and `fail()` | same | keep |
| `apps/api/src/tax-document-compute/tax-document-compute.test-fixtures.ts` | Unit fixture builders | `apps/api/src/tax-document-compute/tax-document-compute.fixtures.ts` | rename |
| `apps/api/src/tax-document-compute/tax-document-compute.integration.ts` | DB integration test | `apps/api/test/tax-document-compute/tax-document-compute.integration.ts` | move |
| `apps/api/src/tax-document-compute/tax-document-compute.test-support.ts` | Disposable-Postgres harness | `apps/api/test/tax-document-compute/tax-document-compute.harness.ts` | move+rename |

### tax-document-date

| Current path | Role | Target path | Decision |
| --- | --- | --- | --- |
| `apps/api/src/tax-document-date/tax-document-date.module.ts` | Feature module (unwired) | same | keep |
| `apps/api/src/tax-document-date/tax-document-date.service.ts` | Document-date service | same | keep |
| `apps/api/src/tax-document-date/tax-document-date.service.spec.ts` | Unit spec | same | keep |
| `apps/api/src/tax-document-date/tax-document-date.policy.ts` | Pure date policy | same | keep |
| `apps/api/src/tax-document-date/tax-document-date.policy.spec.ts` | Unit spec for the policy | same | keep |
| `apps/api/src/tax-document-date/tax-document-date.types.ts` | Document input types | same | keep |
| `apps/api/src/tax-document-date/tax-document-date.errors.ts` | Error family and `fail()` | same | keep |

### tax-option-policy

| Current path | Role | Target path | Decision |
| --- | --- | --- | --- |
| `apps/api/src/tax-option-policy/tax-option-policy.module.ts` | Feature module (unwired) | same | keep |
| `apps/api/src/tax-option-policy/tax-option-policy.service.ts` | Company tax option policy | same | keep |
| `apps/api/src/tax-option-policy/tax-option-policy.integration.ts` | DB integration test | `apps/api/test/tax-option-policy/tax-option-policy.integration.ts` | move |
| `apps/api/src/tax-option-policy/tax-option-policy.test-support.ts` | Disposable-Postgres harness | `apps/api/test/tax-option-policy/tax-option-policy.harness.ts` | move+rename |

### tax-rate-version

| Current path | Role | Target path | Decision |
| --- | --- | --- | --- |
| `apps/api/src/tax-rate-version/tax-rate-version.module.ts` | Feature module (unwired) | same | keep |
| `apps/api/src/tax-rate-version/tax-rate-version.service.ts` | `TaxRateVersionSplitService` (file/class mismatch) | `apps/api/src/tax-rate-version/tax-rate-version-split.service.ts` | rename |
| `apps/api/src/tax-rate-version/tax-rate-version.service.spec.ts` | Unit spec for the split service | `apps/api/src/tax-rate-version/tax-rate-version-split.service.spec.ts` | rename |
| `apps/api/src/tax-rate-version/tax-rate-version.types.ts` | Preview/confirm domain types | same | keep |
| `apps/api/src/tax-rate-version/tax-rate-version.errors.ts` | Error family and `fail()` | same | keep |
| `apps/api/src/tax-rate-version/tax-rate-version.decimal.ts` | Exact decimal text handling | same | keep |
| `apps/api/src/tax-rate-version/tax-rate-version.database-error.ts` | Driver/Prisma error mapping | same | keep |
| `apps/api/src/tax-rate-version/tax-rate-version.preview-validation.ts` | Preview payload validation | same | keep |
| `apps/api/src/tax-rate-version/tax-rate-version.preview.integration.ts` | DB integration test (preview) | `apps/api/test/tax-rate-version/tax-rate-version.preview.integration.ts` | move |
| `apps/api/src/tax-rate-version/tax-rate-version.confirm.integration.ts` | DB integration test (confirm) | `apps/api/test/tax-rate-version/tax-rate-version.confirm.integration.ts` | move |
| `apps/api/src/tax-rate-version/tax-rate-version.test-support.ts` | Disposable-Postgres harness | `apps/api/test/tax-rate-version/tax-rate-version.harness.ts` | move+rename |

## Module-level structure target

```
apps/api/
  src/
    main.ts
    app.module.ts
    app.module.spec.ts
    common/                      # framework-agnostic helpers shared by features
      clock.ts
      read-input.ts
      read-input.spec.ts
      translated-text.ts
      translated-text.spec.ts
    config/                      # startup configuration
      env.schema.ts
      env.schema.spec.ts
    health/
      health.module.ts
      health.controller.ts
      database.health.ts
    mail/
      mail.config.ts
    storage/
      storage.config.ts
    analytic-read/
      analytic-read.module.ts
      analytic-read.service.ts
      analytic-read.types.ts
    partner-read/
      partner-read.module.ts
      partner-read.service.ts
      partner-read.types.ts
    product-read/
      product-read.module.ts
      product-read.service.ts
      product-read.types.ts
    sale-flow-read/
      sale-flow-read.module.ts
      sale-flow-read.service.ts
      sale-flow-read.rows.ts
      sale-flow-read.types.ts
    tax-document-compute/
      tax-document-compute.module.ts
      tax-document-compute.service.ts
      tax-document-compute.service.spec.ts
      tax-document-compute.documents.ts
      tax-document-compute.rows.ts
      tax-document-compute.types.ts
      tax-document-compute.errors.ts
      tax-document-compute.fixtures.ts
    tax-document-date/
      tax-document-date.module.ts
      tax-document-date.service.ts
      tax-document-date.service.spec.ts
      tax-document-date.policy.ts
      tax-document-date.policy.spec.ts
      tax-document-date.types.ts
      tax-document-date.errors.ts
    tax-option-policy/
      tax-option-policy.module.ts
      tax-option-policy.service.ts
    tax-rate-version/
      tax-rate-version.module.ts
      tax-rate-version-split.service.ts
      tax-rate-version-split.service.spec.ts
      tax-rate-version.types.ts
      tax-rate-version.errors.ts
      tax-rate-version.decimal.ts
      tax-rate-version.database-error.ts
      tax-rate-version.preview-validation.ts
  test/                          # DB-backed tests, run explicitly with an admin URL
    analytic-read/
      analytic-read.integration.ts
      analytic-read.harness.ts
    partner-read/
      partner-read.integration.ts
      partner-read.harness.ts
    product-read/
      product-read.integration.ts
      product-read.harness.ts
    sale-flow-read/
      sale-flow-read.integration.ts
      sale-flow-read.harness.ts
      sale-flow-read.seed.ts
    tax-document-compute/
      tax-document-compute.integration.ts
      tax-document-compute.harness.ts
    tax-option-policy/
      tax-option-policy.integration.ts
      tax-option-policy.harness.ts
    tax-rate-version/
      tax-rate-version.preview.integration.ts
      tax-rate-version.confirm.integration.ts
      tax-rate-version.harness.ts
```

Folders that do **not** exist yet and should be created only when needed:

- `src/<feature>/dto/` and `src/<feature>/entities/`: with the first HTTP
  controller of that feature (the `resource` schematic's layout).
- `src/<feature>/<feature>.controller.ts`: with the first route, plus its
  `<feature>.controller.spec.ts`.
- `src/common/errors/` or a global `http-exception.filter.ts`: with the first
  route that can throw a domain error.

## Module boundaries target

- `AppModule` is the only composition root. It imports the infrastructure
  modules (config, Prisma, authentication, authorization, Observe, throttler,
  mail, storage, health) and a feature module only when that feature is
  actually reachable from the app.
- A feature module owns its service and its future controller/DTOs. It exports
  only what another module consumes. Cross-feature imports go module-to-module
  through `exports`, never file-to-file.
- `PrismaModule` and `ConfigModule` are global; feature modules never import
  them and never read `process.env`.
- `src/common/` holds pure helpers with no Nest dependencies. A helper that
  needs DI is a provider in a module, not a file in `common/`.
- Authorization is capability-based (ADR 0016, not on this branch): the global
  guards from `@nestjs/authentication` and `@nestjs/authorization` run first,
  routes declare `@Can(...)`, and pkg-access policy is called from services.
  There is no database row-level security. Do not add role guards or DB-level
  tenant filters as a substitute.
- Feature modules stay out of `AppModule` until they have an authorized seam;
  the current module comments say this explicitly.

## Package adoption matrix

Versions from `apps/api/package.json`.

| Package | Installed | Used today | Adopt / next step |
| --- | --- | --- | --- |
| `@nestjs/common` | 12.6.3 | Decorators, `ValidationPipe`, exceptions | Continue; DTO decorators come with class-validator |
| `@nestjs/core` | 12.6.3 | `NestFactory`, `APP_GUARD` | Continue |
| `@nestjs/platform-node` | 12.6.3 | `NodeAdapter` in `main.ts` | Continue |
| `@nestjs/config` | 12.1.1 | `forRoot` with Zod schema, `ConfigService` | Continue; move schema to `config/` |
| `@nestjs/authentication` | 0.1.8 | Global authentication guard, `@Public` | Continue; every new route declares public or authenticated |
| `@nestjs/authorization` | 0.1.4 | Global authorization guard, `@Can.Anyone` on health | Add `@Can(<Policy>, <action>)` when the first policy route lands (ADR 0016) |
| `@nestjs/mail` | 0.0.2 | `MailModule.forRootAsync` + file transport | Add a consumer when a feature sends mail; no dead service yet |
| `@nestjs/storage` | 0.0.5 | `StorageModule.forRootAsync` + S3/R2 disk | Add a consumer when a feature stores files; no dead service yet |
| `@nestjs/terminus` | 12.2.0 | `/health/live`, `/health/ready` with a Prisma indicator | Continue; add controller/e2e specs (slice 5) |
| `@nestjs/throttler` | 6.8.0 | Global `ThrottlerGuard` (100/min) | Add per-route `@Throttle`/`@SkipThrottle` only with a measured need |
| `@nestjs/observe` | 0.3.30 | Module + `ObserveInstrument`, disabled without keys | Continue |
| `@nestjs/swagger` | 12.1.3 | Document + UI in `main.ts`; CLI plugin configured | Adopt `@ApiProperty`/`@ApiTags` with the first DTO/controller |
| `@nestjs/testing` | 12.6.3 | Every spec and harness builds a `TestingModule` | Continue |
| `@nestjs/cli` / `@nestjs/schematics` | 12.0.15 / 12.0.17 | Dev generators only | Use for new artifacts |
| `class-validator` / `class-transformer` | 0.15.1 / 0.5.1 | Installed, never imported (only `ValidationPipe` references them) | Adopt with the first request DTO; do not keep both Zod and class-validator on one parameter |
| `zod` | 4.6.7 | `env.schema.ts` | Keep for configuration; optional for `@Body({ schema })` |

## Ordered refactor plan

Each slice is independently verifiable and behavior-preserving unless marked
**behavior change**. Slices 1-4 are pure refactors; 5-6 need their own ticket.

### Slice 1: shared helpers into `common/`

- Moves: `clock.ts`, `read-input.ts`, `read-input.spec.ts`,
  `translated-text.ts`, `translated-text.spec.ts` to `src/common/`.
- Changes: import paths in `partner-read.service.ts`, `product-read.service.ts`,
  `analytic-read.service.ts`, `sale-flow-read.service.ts`,
  `tax-document-date.service.ts` and `tax-document-compute.service.ts`.
- Verify: `grep -r "from '../read-input'\|from '../clock'\|from '../translated-text'" apps/api/src`
  is empty; `bun test ./src/common` passes; `bun check`, `bun lint`,
  `bun run lint:boundaries` pass.

### Slice 2: environment schema into `config/`

- Moves: `env.schema.ts` and `env.schema.spec.ts` to `src/config/`.
- Changes: `app.module.ts` import becomes `./config/env.schema`.
- Verify: `bun test ./src/config/env.schema.spec.ts ./src/app.module.spec.ts`;
  `bun check`; booting the app still fails closed on a missing env.

### Slice 3: DB-backed tests into `test/`

- Moves: the 8 `.integration.ts` tests, 7 `.test-support.ts` harnesses and
  `sale-flow-read.seed.ts` into `test/<feature>/`; harnesses are renamed
  `.harness.ts`.
- Changes: relative imports in each moved file point at `../../src/<feature>/...`
  and at `./<feature>.harness`.
- Verify: `find apps/api/src -name '*.integration.ts' -o -name '*test-support*'`
  is empty; `bun test --check` runs only unit specs and passes; one moved
  integration test passes with its `*_TEST_ADMIN_URL`; `bun check` passes.
- Note: no `package.json` change is needed. `bun test` does not discover
  `.integration.ts`, so the default suite stays green without a database.

### Slice 4: naming alignment

- `tax-document-compute.test-fixtures.ts` -> `tax-document-compute.fixtures.ts`
  (update the service spec import).
- `tax-rate-version.service.ts` -> `tax-rate-version-split.service.ts` and
  `tax-rate-version.service.spec.ts` -> `tax-rate-version-split.service.spec.ts`
  (update module, harness and integration imports).
- Verify: `grep -r "tax-rate-version.service\|test-fixtures\|test-support" apps/api`
  is empty; the two feature test folders pass; `bun check`, `bun lint` pass.

### Slice 5: cover the only HTTP surface (tests only)

- Adds `health.controller.spec.ts` (unit, with a mocked `HealthCheckService`
  and indicator) and `test/health.e2e-spec.ts` (Node adapter, asserts
  `GET /health/live` and `GET /health/ready`).
- Why now: health is the only reachable controller, so it is the only place
  where controller and e2e conventions can be proved before more routes exist.
- Verify: `bun test --check` and the new e2e spec pass; the Swagger document at
  `/docs` still builds.

### Slice 6: first authorized business route (**behavior change**)

- Adds `tax-rate-version.controller.ts`, `dto/preview-tax-rate-version-split.dto.ts`,
  `dto/confirm-tax-rate-version-split.dto.ts`, an exception filter mapping
  `TaxRateVersionSplitError` to HTTP statuses, `@Can` capabilities per
  ADR 0016, Swagger decorators, and imports `TaxRateVersionModule` into
  `AppModule`.
- This is the slice that adopts class-validator/class-transformer and the
  Swagger decorators for real; it needs its own ticket and an authorization
  policy in `pkg-access`.
- Verify: controller spec, e2e spec (authorized and denied cases), Swagger
  document lists the routes, `bun check`.

## Unknowns and non-goals

Unknowns:

- ADR 0016 is in PR #176, not on this branch. The exact pkg-access policy API
  and capability names are unknown; this audit only records the boundary
  (global auth guards, `@Can` on routes, policy called from services, no RLS).
- Whether the eight unwired feature modules will ever be exposed over HTTP,
  and with which DTOs, is undecided. They stay unimported until that ticket.
- Whether `.integration.ts` suites run in CI: today they need a manual
  `*_TEST_ADMIN_URL` and are run by path. No script exists.
- Whether `.types.ts` should be split into one `.interface.ts` per type:
  deferred until a public DTO exists. Grouped type-only files are the current
  repo convention.
- The exact Odoo parity of the read services is tracked in the Odoo
  compatibility ledger, not here.

Non-goals of the refactor (slices 1-4):

- No behavior change, no new routes, no new providers registered in
  `AppModule`, no change to module imports/exports beyond what the moves
  require.
- No Prisma schema change and no database migration.
- No `package.json` script or dependency change.
- No merge or split of services, no change to their public method signatures.
- No move between workspace packages.

## Community compatibility check (Context7, 2026-12-08)

Re-checked against the official NestJS documentation served by Context7
(`/nestjs/docs.nestjs.com`: modules, testing, authorization and validation
chapters) after slices 1-4 and the `main` rebase.

Aligned: the `src/main.ts` + `src/app.module.ts` layout, one folder per feature
module with `<name>.module|controller|service|spec.ts`, module encapsulation and
dynamic `forRootAsync` modules, constructor injection with `private readonly`,
`@nestjs/testing` in 8 test files, the global `ValidationPipe`, `SwaggerModule`
in `main.ts`, `@nestjs/terminus` health with `@HealthCheck`, `AuthenticationModule`
before `AuthorizationModule`, and `@Can.Anyone()` on the public health routes.

Deviations, with intent:

| Deviation | Why |
| --- | --- |
| Relative imports without `.js` (the docs' ESM examples use `.js`) | Repo rule: `module: Preserve` + bundler resolution (AGENTS.md) |
| `test/` holds DB-backed `*.integration.ts` and harnesses; no `*.e2e-spec.ts` yet | E2E coverage is slice 5 |
| Extra role suffixes (`.types`, `.rows`, `.policy`, `.harness`, `.seed`, `.fixtures`, `.documents`, `.database-error`, `.decimal`) | Repo vocabulary beyond the Nest artifact set |
| No `dto/` folder, no class-validator DTO, no exception filter yet | No request DTO or business route exists; slice 6 |
| Nine feature modules not imported by `AppModule` | Intentionally unwired until an authorized seam exists |
| Authorization decided in `pkg-access` at the service layer, not with `@Can` policy classes | ADR 0016; a future route should add the framework guard on top |
| `void bootstrap()` instead of the docs' `await bootstrap()` | Cosmetic; ESM supports top-level await |
| `bun test` instead of Jest or Vitest | Repo toolchain |

Open recommendations: add the health controller spec and `test/health.e2e-spec.ts`
(slice 5); with the first business route, add `dto/`, class-validator,
`@ApiProperty`, an exception filter and `@Can` policy classes while the service
keeps the record-level `pkg-access` check (slice 6).