# Phased map and handoff workflow (issue #23)

This document is a **plan and handoff contract**. It does not implement a
boundary, port an addon, or prove parity. The selected analytic representation is
in [ADR 0003](adr/0003-fixed-analytic-representation.md). The executable analytic
and migration slices are in
[ANALYTIC-MIGRATION-PLAN.md](ANALYTIC-MIGRATION-PLAN.md). GitHub issue #23 is
project data. Its
destination is a shared, decision-complete, phased map and handoff workflow for
an independent rewrite of Odoo Server 20.0 into TypeScript NestJS + NextJS +
Rust worker + Prisma/PostgreSQL + Turborepo modular monolith. The destination
includes compatible input/output, full internal rewrite with no deadcode or old
runtime, measured improvements, verification, data migration, release,
stop-lines, and licensing/operations evidence. It forbids silent drops, test
weakening, skipped tests, invented evidence, and untested claims of exactness,
security, or performance.

## Actual state at the base commit

- The API is an infrastructure scaffold. No business route, credential
  provider, or sign-in route exists. See [current status](DIFF.md#implemented-or-current).
- Seven of 632 production addon candidates have partial storage. 625 have no
  mapped storage. No addon has verified complete behavior. See
  `packages/pkg-db/docs/community-schema-scope.md:106-133`.
- Zero of 237 production localization candidates are implemented. The 36
  test-only addons, one development tool, and one non-installable addon stay in
  scope for classification. See `community-schema-scope.md:8-62`.
- The base snapshot has 136 physical tables; 63 have partial target mappings
  and 73 do not. The 67-addon profile has 521 tables. Neither is a complete
  Community inventory. See `community-schema-scope.md:64-104`.
- `docs/CONTRACT-MAP.md` is an inventory of 20 requested surfaces. It is not
  proof of a complete per-addon contract, a ported boundary, or a passing Odoo
  contract test. See `CONTRACT-MAP.md:1-6,56-79`.
- Test-pass counts in earlier worker reports are reported, not re-run in this
  documentation task. No parity claim rests on them.
- Sanitized reference evidence now resolves in
  `packages/pkg-db/docs/evidence/`. Snapshot-derived claims remain reported and
  unverified. See `packages/pkg-db/docs/evidence/README.md`.

## Decision register

A phase may not start its execution slice until its blocking decisions are
decided and recorded. `open` means no decision was made in this task.

| ID  | Decision needed                                                                           | Status                                                                                   | Stop line                                                                                                                                                                                     |
| --- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Static representation of analytic-plan generated fields and migration of generated values | selected: fixed relational representation (ADR 0003); not implemented; oracle unverified | No analytic or accounting slice that depends on plan fields may claim parity until generated-value, hierarchy, rounding and oracle cases pass. See ADR 0003 and `ANALYTIC-MIGRATION-PLAN.md`. |
| D2  | Editable statutory tax configuration versus `rule:prisma:no-runtime-statutory-config`     | separation selected; rule not waived; approval blocked; no patch                         | No tax slice starts. No exception is assumed or invented. See `docs/DECISIONS-PENDING.md`.                                                                                                    |
| D3  | Define the contract tests required to re-enable deferred RPC and OWL/QWeb                 | deferral decided; re-enablement criteria open                                            | No RPC or view descriptor may be dropped silently. See [contract map](CONTRACT-MAP.md).                                                                                                       |
| D4  | Legacy ID resolution and generated BigInt identity mapping                                | decided in principle, not implemented                                                    | Ambiguous legacy IDs fail closed. See [target differences](DIFF.md#approved-target-differences).                                                                                              |
| D5  | Access-rule conversion and fail-closed behavior                                           | decided in principle, evaluator not implemented                                          | Unconverted rules deny. See [target differences](DIFF.md#approved-target-differences).                                                                                                        |
| D6  | Credential providers, session rotation, and password reset flow                           | open                                                                                     | No sign-in route may claim parity with Odoo. See [contract map](CONTRACT-MAP.md).                                                                                                             |
| D7  | Job-table trigger semantics and worker replacement protocol                               | open                                                                                     | No cron execution parity claim. See [contract map](CONTRACT-MAP.md).                                                                                                                          |
| D8  | Import/export format, renderer, rounding and ordering comparison cases                    | open                                                                                     | No import, report, or money parity claim. See [contract map](CONTRACT-MAP.md).                                                                                                                |
| D9  | Per-addon contract inventory beyond the 20 surfaces                                       | open                                                                                     | Status stays `unknown` per addon. See [contract map](CONTRACT-MAP.md).                                                                                                                        |

## Dependency order

Follow each addon manifest, not the family table order. Verified manifest
dependencies in the read-only checkout:

- `analytic` depends on `base`, `mail`, `uom`
  (`addons/analytic/__manifest__.py:7`).
- `account` depends on `base_setup`, `onboarding`, `product`, `analytic`,
  `portal`, `digest` (`addons/account/__manifest__.py:16`).
- `sale` depends on `sales_team`, `account_payment`, `utm`
  (`addons/sale/__manifest__.py:11-15`); `account_payment` implies `account`,
  `payment`, and `portal`.
- `stock` depends on `product`, `barcodes_gs1_nomenclature`, `digest`
  (`addons/stock/__manifest__.py:8`).
- `product` depends on `mail` and `uom`; `sale_stock` depends on `sale` and
  `stock_account`. See `community-schema-scope.md:40-44`.

The first selected slice of issue #27 was the 26-addon closure of `account +
sale + stock`. Later instructions broadened the goal to all discoverable
Community addons and localizations. The 26-addon closure is not the complete
goal.

| Phase | Scope                                                                               | Entry condition                                                         | Slice deliverables and exit condition                                                                                                                   |
| ----- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0     | Evidence and contract inventory                                                     | Published sanitized evidence and source commit pinned                   | Every cited artifact resolves. Each surface in `CONTRACT-MAP.md` has a classification and a source path. Exit: no dangling evidence reference.          |
| 1     | Base metadata, access storage, canonical identities                                 | D4 and D5 stop lines recorded                                           | Contracts, schema, DTOs, tests, and oracle evidence for each slice together. Exit: catalog checks and fail-closed rules verified.                       |
| 2     | Communication and product prerequisites (`mail`, `uom`, `product`)                  | Phase 1 identities reused                                               | Same four deliverables. Exit: no duplicate canonical identity; addon scope stays partial until verified.                                                |
| 3     | Analytic (`analytic`)                                                               | D1 representation selected (ADR 0003); generated-value evidence pending | Same four deliverables plus generated-value migration evidence. Exit: source-backed oracle cases exist; storage alone is not parity.                    |
| 4     | Accounting (`account`, tax)                                                         | D1 and D2 decided and approved                                          | Same four deliverables. Exit: tax configuration decision recorded; no unapproved exception.                                                             |
| 5     | Sales, CRM, and point of sale (`sales_team`, `sale`, related)                       | Phases 2 and 4 done for this slice                                      | Same four deliverables. Exit: shared accounting and partner identities preserved.                                                                       |
| 6     | Inventory, procurement, manufacturing (`stock`, `sale_stock`, `stock_account`, MRP) | Phases 2 and 4 done for this slice                                      | Same four deliverables. Exit: move direction and quantity oracle recorded; no silent index drop.                                                        |
| 7     | People, projects, operations                                                        | Dependencies verified from manifests                                    | Same four deliverables. Exit: no addon omitted without classification.                                                                                  |
| 8     | Website, marketing, events (`utm` and the rest)                                     | Dependencies verified                                                   | Same four deliverables plus a D3 decision before any RPC or view work.                                                                                  |
| 9     | Payment, delivery, other platform and integrations                                  | Dependencies verified                                                   | Same four deliverables. Exit: external-service boundary classified as `reuse external` or `unknown`, never assumed.                                     |
| 10    | Localizations (237 production candidates)                                           | Per-country profile installed and verified                              | Same four deliverables per country. Exit: no country claimed from the US-only core profile.                                                             |
| 11    | Test-purpose addons, development tool, non-installable manifest                     | Disposition recorded for each                                           | Tests preserve test purpose. `iot_drivers` stays non-installable. Exit: no silent drop.                                                                 |
| 12    | Verification, data migration, release, operations evidence                          | All prior phases meet their exit conditions                             | Oracle comparisons, migration replay, rollback checks, licensing and operations evidence. Exit: handoff package complete; no execution claim made here. |

## Per-slice handoff contract

A slice is handed off for execution only when all items below are attached.
Missing items keep the slice `unknown` or `blocked`.

1. Source citations: exact paths and line numbers in `odoo-old/`.
2. Contract map rows: classification for every boundary the slice touches.
3. Schema: additive migration and catalog assertions, with rollback check.
4. DTOs: typed request and response shapes for the API seam.
5. Tests: real assertions, including a fail-closed case and a regression for
   each corrected behavior. Tests must not be weakened or skipped.
6. Oracle evidence: published sanitized capture or synthetic oracle under
   `packages/pkg-db/docs/evidence/`, with checksum and reproduction command.
7. Ledger entry in `docs/DIFF.md`: Odoo behavior, target behavior, status, and
   evidence. Planned behavior is never described as implemented.
8. An ADR for any hard-to-reverse decision. No ADR here may contradict an
   accepted base ADR.
9. Updated status in `docs/ANALYTIC-MIGRATION-PLAN.md` in the same PR as the
   `docs/DIFF.md` entry (and an update to
   `skills/migrate-to-new-odoo-era/` only if client-facing migration contracts
   change, keeping the skill free of repository references).

## Stop lines

Stop the affected slice and escalate when any of these is true:

- A required decision is still `open` or blocked (D1, D2, D3, D6, D7, D8, D9).
- Evidence cannot be reproduced from the repository; keep the claim as
  reported and unverified instead of asserting verification.
- A legacy ID, link direction, or paper-format reference is ambiguous. Fail
  closed; do not guess from numeric equality.
- A localization is not installed in a fresh isolated profile.
- A test would be skipped, weakened, or replaced by a reported pass.
- A data dump, credential, customer addon body, or snapshot artifact would be
  copied into the repository.

## Source and scope limits

The Odoo source was read only at commit
`67611077d3eee3553491e6e6a8afe5d538dbeb7b`. No code, Prisma schema,
migration, test, configuration, or lockfile was changed by this plan. All
addon and localization scope is preserved; no scope is dropped as out of scope
without a recorded decision.
