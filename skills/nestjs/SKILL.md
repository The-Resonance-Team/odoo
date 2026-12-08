---
name: nestjs
description: "Build, review, or refactor NestJS code in this repository (apps/api and any future Nest application or library): project layout, file naming from the Nest CLI schematics, module boundaries, dependency injection and provider scopes, controllers and routing, DTO validation with class-validator or Zod, configuration, exception filters, guards/interceptors/pipes/middleware, lifecycle hooks, @nestjs/testing unit and e2e tests, Swagger, and the @nestjs packages in use."
---

# NestJS

Applies to every Nest application and library in this repo (currently `apps/api`).
The rules are Nest's documented conventions; where this repo narrows or extends
them the rule says **repo** and names the local source. Citations:
`[docs: <path>]` is https://docs.nestjs.com/<path>, `[schematic: <name>]` is the
Nest CLI generator verified in `apps/api` with
`bun x nest generate <name> demo --dry-run` (@nestjs/cli 12.0.15).

## Project layout

- One folder per feature module under `src/`, named after the feature: `src/<feature>/<feature>.module.ts`. The root module is `src/app.module.ts`; the entry point is `src/main.ts`. [docs: first-steps]
- Keep the Nest building blocks of a feature together in its folder (module, controller, service, DTOs, specs). [docs: modules]
- Register every provider in a module's `providers`; expose it to other modules only through `exports`. [docs: modules]
- Shared framework-agnostic helpers used by two or more features live in `src/common/`; the environment schema lives in `src/config/`; DB-backed integration tests live in `test/<feature>/`. **repo**, see `apps/api/docs/nestjs-audit.md`
- Import workspace packages only through their entry points (`@odoo/pkg-tax`, `@odoo/pkg-tax/rate-version`), never their subfolders. **repo**: `packages/README.md`

## File naming

The Nest CLI is the source of truth. Verified dry-runs in `apps/api`:

| Artifact | Files generated | Class |
| --- | --- | --- |
| module | `<name>.module.ts` | `<Name>Module` |
| controller | `<name>.controller.ts`, `<name>.controller.spec.ts` | `<Name>Controller` |
| service | `<name>.service.ts`, `<name>.service.spec.ts` | `<Name>Service` |
| provider | `<name>.ts`, `<name>.spec.ts` | `<Name>` |
| resource | `<name>.module.ts`, `<name>.controller.ts`, `<name>.service.ts`, `dto/create-<name>.dto.ts`, `dto/update-<name>.dto.ts`, `entities/<name>.entity.ts` | CRUD set |
| guard | `<name>.guard.ts`, `<name>.guard.spec.ts` | `<Name>Guard` |
| interceptor | `<name>.interceptor.ts`, `<name>.interceptor.spec.ts` | `<Name>Interceptor` |
| pipe | `<name>.pipe.ts`, `<name>.pipe.spec.ts` | `<Name>Pipe` |
| filter | `<name>.filter.ts`, `<name>.filter.spec.ts` | `<Name>Filter` |
| middleware | `<name>.middleware.ts`, `<name>.middleware.spec.ts` | `<Name>Middleware` |
| decorator | `<name>.decorator.ts` | - |
| interface | `<name>.interface.ts` | - |

[schematic: module/controller/service/provider/resource/guard/interceptor/pipe/filter/middleware/decorator/interface]

- The file base name is the kebab-case class name without the artifact word: `TaxOptionPolicyService` -> `tax-option-policy.service.ts`. Rename the file when the class changes; never keep a mismatched pair. [schematic: service]
- Unit specs are `<name>.spec.ts` next to the code; end-to-end specs are `<name>.e2e-spec.ts` under `test/`. Do not mix `.test.ts` and `.spec.ts`. [docs: fundamentals/testing] [schematic: controller]
- Non-artifact files use `<feature>.<role>.ts` with a role from the repo vocabulary: `types` (type-only declarations), `errors` (one error family), `policy` (pure decision function), `rows` (Prisma selects, row shapes, row mappers), `documents` (document loaders), `decimal`, `preview-validation`, `database-error`, `config` (dynamic-module options factory), `fixtures` (test data), `harness` (disposable-Postgres test harness), `seed` (SQL seed), `integration` (DB-backed test). A new role suffix is a design decision, not a default. **repo**
- `.integration.ts` names DB-backed tests that need an admin URL and must stay out of default `bun test` discovery; run them by path. **repo**

## Modules and imports

- `@Module({ imports, controllers, providers, exports })`: a module encapsulates its providers; `exports` is its public API. [docs: modules]
- `imports` lists exactly the modules whose exported providers the module uses; remove unused imports. [docs: modules]
- Use `@Global()` only for app-wide infrastructure (configuration, database) and register it once in the root module. Feature modules are never global. [docs: modules]
- Prefer an explicit import over a global module; globals hide the dependency graph. [docs: modules]
- `AppModule` is the composition root: env validation, database, authentication/authorization, Observe, throttling, mail, storage, health. Add a feature module there only when the app actually uses it. [docs: first-steps]
- Avoid circular imports; a cycle means the seam is wrong. `forwardRef` is a last resort and needs a comment. [docs: fundamentals/circular-dependency]
- Dynamic modules expose `forRoot`/`forRootAsync`; async factories read `ConfigService` and are registered with `imports: [ConfigModule], inject: [ConfigService]`. [docs: fundamentals/dynamic-modules]

## Dependency injection and provider scopes

- Constructor injection; `@Injectable()` on every injectable. Nest resolves by the class token that exists at runtime. [docs: providers]
- Never `import type` a class you inject: the import is erased and Nest fails at startup. Use `import type` for plain types only. [docs: providers]
- Use `@Inject(TOKEN)` for non-class providers and `@Optional()` for optional dependencies. [docs: fundamentals/custom-providers]
- Providers are singletons (`Scope.DEFAULT`) by default, and that is recommended. Use `Scope.REQUEST` only for per-request state and `Scope.TRANSIENT` for per-consumer instances. Request scope bubbles to dependents. [docs: fundamentals/injection-scopes]
- Request-scoped providers cost one instance per request; prefer a singleton plus request data passed as arguments (this repo's services already take inputs explicitly). [docs: fundamentals/injection-scopes]
- Register middleware, guards, pipes, interceptors and filters that need DI through the module (`APP_*` tokens or `configure()`), not `app.useGlobal*` in `main.ts`. [docs: guards]

## Controllers and routing

- `@Controller('<path>')` is required; method decorators (`@Get`, `@Post`, `@Put`, `@Patch`, `@Delete`) define the route together with the controller prefix. [docs: controllers]
- Controllers handle HTTP only: read the request, call a service, return the result. Business rules live in providers. [docs: providers]
- Return the value and let Nest serialize it. Use `@Res()` only for the platform response, and `@Res({ passthrough: true })` to keep Nest in charge of the rest. [docs: controllers]
- GET defaults to 200 and POST to 201; add `@HttpCode(...)` when the action is not a creation. [docs: controllers]
- Read inputs with `@Body()`, `@Query()`, `@Param()`; bind transformation pipes per parameter (`@Param('id', ParseIntPipe)`). [docs: controllers]
- Declare static routes before parametric ones: on Express `/users/:id` shadows `/users/me`. [docs: controllers]
- Every route declares its authorization: `@Can(...)`, `@Can.Anyone()` or `@Public()`; the global guards deny by default. [docs: security/authorization]
- The health controller is the pattern for liveness/readiness: `@Public() @Can.Anyone()` plus `@HealthCheck()`. [docs: reliability/terminus]

## DTOs and validation

- HTTP request DTOs are classes, not interfaces: `dto/create-<name>.dto.ts`, `dto/update-<name>.dto.ts`. Interfaces are erased and pipes cannot read them. [docs: application/validation]
- Use class-validator decorators on DTO classes with the global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform` in `main.ts`). [docs: application/validation]
- Do not use `@IsOptional()` when `null` must be rejected; use `@ValidateIf((_, value) => value !== undefined)`. [docs: application/validation]
- Zod is this repo's configuration validator (`env.schema.ts` through `ConfigModule`'s `validationSchema`). It is also usable for request schemas with `StandardSchemaValidationPipe` and `@Body({ schema })`. Do not validate the same value twice or mix both styles on one parameter. [docs: application/validation] [docs: application/configuration]
- `apps/api` today has no DTO classes and no class-validator decorators; `ValidationPipe` is configured but nothing uses it. Add DTOs with the first real HTTP route. **repo**
- Domain results are plain readonly interfaces in `<feature>.types.ts`; they are not DTOs. Keep DTOs at the HTTP boundary and map to/from domain types.

## Configuration

- `ConfigModule.forRoot({ isGlobal: true, validationSchema })` in `AppModule`; validate at startup and never read `process.env` in feature code. [docs: application/configuration]
- Inject `ConfigService`: `getOrThrow<T>(key)` for required values, `get<T>(key, default)` for optional ones. [docs: application/configuration]
- Module option factories (`createMailOptions`, `createStorageOptions`) live next to their feature and are passed to `forRootAsync({ imports: [ConfigModule], inject: [ConfigService], useFactory })`. [docs: application/configuration]
- Typed namespaces use `registerAs('<namespace>', ...)` and `ConfigType`. [docs: application/configuration]

## Errors and exception filters

- Throw `HttpException` or a built-in subclass (`BadRequestException`, `NotFoundException`, ...) at the HTTP boundary; the built-in global filter formats `{ statusCode, message, error }`. [docs: exception-filters]
- Custom exceptions extend `HttpException`; pass the underlying error as `cause`, never as the response body. [docs: exception-filters]
- v12 has a machine-readable `errorCode` option serialized into the body; clients branch on it instead of on messages. [docs: exception-filters]
- Domain services throw their own error family (`<Feature>Error` with a `code` union and a `fail()` helper). A controller or exception filter maps it to an HTTP exception; never leak a Prisma/driver error. **repo**, consistent with [docs: exception-filters]
- Filters implement `ExceptionFilter` and `@Catch(...)`; bind with `@UseFilters` or `APP_FILTER` when they need DI. Method/controller filters do not catch middleware errors; only global ones do. [docs: exception-filters]

## Guards, interceptors, pipes and middleware

- Execution order: middleware -> guards -> interceptors -> pipes -> handler. [docs: guards]
- Guard: `@Injectable()` + `CanActivate`; bind with `@UseGuards` or `APP_GUARD`. Guards make authorization decisions. [docs: guards]
- Interceptor: `NestInterceptor` + `intercept(context, next)`; wrap `next.handle()` with RxJS; bind with `@UseInterceptors` or `APP_INTERCEPTOR`. [docs: interceptors]
- Pipe: `PipeTransform`; transform or validate. Prefer parameter-level built-ins and global body validation. [docs: pipes]
- Middleware: a class implementing `NestMiddleware` or a function; register in `configure(consumer)` of a module implementing `NestModule`. Use functional middleware when it has no dependencies. [docs: middleware]
- `apps/api` already runs the global Authentication and Authorization guards (import order is checked at startup: keep `AuthenticationModule` before `AuthorizationModule`) plus `ThrottlerGuard` registered with `APP_GUARD` in `AppModule`. Do not add a competing role guard. Capability checks go through `@Can(...)` and the pkg-access policy called from services (ADR 0016). [docs: security/authorization]

## Lifecycle hooks

- `onModuleInit` runs after the module's dependencies resolve; `onApplicationBootstrap` after all modules initialize; `onModuleDestroy`, `beforeApplicationShutdown`, `onApplicationShutdown` run on `app.close()` or signals. [docs: fundamentals/lifecycle-events]
- Shutdown hooks require `app.enableShutdownHooks()` (already called in `main.ts`). [docs: fundamentals/lifecycle-events]
- Hooks do not run for request-scoped classes. [docs: fundamentals/lifecycle-events]

## Testing

- Unit: `<name>.spec.ts` next to the code, with this repo's `bun:test` runner and `@nestjs/testing` when DI matters: `Test.createTestingModule({ ... }).compile()`, then `moduleRef.get(...)`. [docs: fundamentals/testing] **repo**: runner is Bun, not Vitest/Jest.
- Override dependencies with `.overrideProvider(X).useValue(...)`; auto-mock with `.useMocker(...)`; override global enhancers with `overrideGuard/overrideInterceptor/overrideFilter/overridePipe`. [docs: fundamentals/testing]
- E2E: `test/<feature>.e2e-spec.ts`, `createNestApplication()`, Supertest (or `app.inject()` on the Node adapter), and close the app in `afterAll`. [docs: fundamentals/testing]
- This repo's DB-backed tests are <feature>.integration.ts under test/: they create a disposable PostgreSQL database, replay migrations through `@odoo/pkg-db/migration-fixture`, seed with `pg`, build a `TestingModule`, and drop the database on cleanup. They require the feature's `*_TEST_ADMIN_URL`. **repo**
- Do not rename `.integration.ts` to `.spec.ts` unless the suite runs without an admin database: `bun test --check` must stay green on a clean checkout. **repo**
- Keep a unit spec for service logic and a DB integration test for query/constraint behavior. [docs: fundamentals/testing]

## Swagger

- `main.ts` builds the document from `DocumentBuilder` and serves it at `docs` with `SwaggerModule.setup`; keep the document factory lazy. [docs: openapi/introduction]
- DTOs get `@ApiProperty`/`@ApiPropertyOptional`, controllers `@ApiTags`/`@ApiOperation`; the CLI plugin in `nest-cli.json` infers comments and types (`dtoFileNameSuffix`, `controllerFileNameSuffix`). [docs: openapi/introduction]
- The Swagger UI route is outside Nest's router, so it is not listed in the document itself. [docs: openapi/introduction]

## @nestjs packages in use

| Package | Purpose | Used in apps/api |
| --- | --- | --- |
| `@nestjs/common` | Decorators, pipes, exceptions, HTTP utilities | Everywhere |
| `@nestjs/core` | Modules, DI container, request pipeline, `APP_*` tokens | `app.module.ts`, `main.ts` |
| `@nestjs/platform-node` | `NodeAdapter`: Nest on `node:http` | `main.ts` |
| `@nestjs/config` | `.env` loading, startup validation, `ConfigService` | `app.module.ts`, `main.ts`, mail/storage config |
| `@nestjs/authentication` | Sign-in, sessions, global authentication guard | `app.module.ts`, `health.controller.ts` (`@Public`) |
| `@nestjs/authorization` | Policy-based authorization, global guard, `@Can` | `app.module.ts`, `health.controller.ts` (`@Can.Anyone`) |
| `@nestjs/mail` | Mailer and transports | `app.module.ts`, `mail.config.ts` |
| `@nestjs/storage` | Disk abstraction (local, S3/R2) | `app.module.ts`, `storage.config.ts` |
| `@nestjs/terminus` | Liveness/readiness health checks | `health/` |
| `@nestjs/throttler` | Rate limiting, `ThrottlerGuard` | `app.module.ts` |
| `@nestjs/observe` | APM/tracing instrumentation | `app.module.ts`, `main.ts` |
| `@nestjs/swagger` | OpenAPI document and Swagger UI | `main.ts`, `nest-cli.json` plugin |
| `@nestjs/testing` | `Test.createTestingModule` for unit/integration tests | All specs and harnesses |
| `@nestjs/cli`, `@nestjs/schematics` | Generators and build (dev only) | Scripts, `nest-cli.json` |

- Prefer a first-party package over adding another library for the same need. [docs: faq/batteries-included]

## Where the docs and this repo differ

The documented rule is listed first; the repo override follows.

- **ESM relative imports**: the docs write `./cats.service.js` in ESM projects; this repo writes `./cats.service` (no extension) because `apps/api` compiles with `module: Preserve` and `moduleResolution: bundler`. Keep extensionless specifiers. **repo**: `AGENTS.md`
- **Test runner**: the docs default to Vitest (Jest for CommonJS); this repo uses `bun:test`. [docs: fundamentals/testing] **repo**
- **Test suffixes**: the docs allow `.spec` or `.test` plus `.e2e-spec`; this repo standardizes on `.spec.ts` for units and `.integration.ts` for DB-backed tests. [docs: fundamentals/testing] **repo**
- **Layout**: the docs keep a feature's code in its feature folder and its e2e tests under `test/`; this repo adds `src/common/` and `src/config/`, and keeps DB-backed integration tests under `test/`. **repo**

## Before adding a file

1. Pick the folder: the feature module it belongs to, or `common/` if two features use it.
2. Pick the artifact suffix from the naming table; if it is not a Nest artifact, use an existing repo role suffix.
3. Name the file after the class (kebab-case, artifact word removed).
4. Register providers/controllers in the module; export only what other modules may use.
5. Add the unit spec next to it; add a DB integration test under `test/` when it touches PostgreSQL.
6. Run `bun fmt`, `bun lint`, `bun run lint:boundaries`, `bun check` from the repository root.
