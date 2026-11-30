# @odoo/app-api

NestJS 12 API for the Odoo rewrite. Runs on Bun with the Node HTTP adapter. The Nest CLI builder is SWC; `typeCheck` stays on so DTO metadata and the Swagger CLI plugin still work.

## Setup

1. Copy `.env.example` to `.env` and fill the R2 credentials (the local `.env` is gitignored).
2. Start the database: `docker compose up -d postgres`.
3. Install dependencies: `bun install`.
4. Generate Prisma Client: `bun --filter @odoo/pkg-db generate`.
5. Apply migrations: `cd packages/pkg-db && bunx --bun prisma migrate deploy`.

## Run

- Foreground: `bun --filter @odoo/app-api start`
- Watch: `bun --filter @odoo/app-api start:dev`
- Built output: `bun --filter @odoo/app-api build && bun --filter @odoo/app-api start:prod`

Endpoints: `GET /health/live`, `GET /health/ready`, `GET /docs`.

## Human step

Observability is wired but not linked. Run `npx @nestjs/observe link` in this directory when you are ready to connect a dashboard; it writes the key pair to `.env`. Do not write keys by hand.

## Gates

Format, lint, typecheck, tests and build are wired to the root scripts (`bun fmt`, `bun lint`, `bun check`, `bun run test`, `bun run build`).
