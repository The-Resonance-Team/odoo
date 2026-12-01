---
name: migrate-to-new-odoo-era
description: "Migrate an existing Odoo installation to the new Odoo rewrite from a client workspace. Use when inventorying Odoo addons, custom fields, or integrations, mapping analytic plans and distributions, converting identities, access rules, or credentials, validating or authoring idempotent migration scripts, or evaluating cutover readiness."
---

# Migrate to the new Odoo era

Route client-side migration analysis, script authoring/validation, and cutover
readiness for moving an existing Odoo **source installation** to the new Odoo
rewrite without cloning the rewrite repository. Read the branch needed below,
then finish with **Completion Report**.

## Terminology

- **Source installation**: Existing Odoo deployment whose records, files,
  configuration, access rules, and integrations are being migrated.
- **Legacy identity**: `(source installation, Odoo model, source record ID)`
  identifying a source record within its installation.
- **Canonical identity**: Target entity identity (generated 64-bit integer) in
  the rewrite; never inferred from equal numeric source IDs.
- **Unresolved reference**: Source reference whose target canonical identity is
  missing, ambiguous, or conflicting.
- **Quarantine**: Append-only retention of unresolved or invalid source values
  that keeps the affected scope blocked and never marks a blocked item complete.
- **Cutover**: Final switchover from a write-frozen source installation to a
  verified target rewrite deployment.

## Branches

| When | Read |
| --- | --- |
| Inventorying the source system, running preflight, validating/writing scripts, files, integrations, or cutover gates | [Execution safety](references/execution-safety.md) |
| Migrating analytic plans, accounts, `analytic_distribution`, applicability, or reparent/company changes | [Analytic](references/analytic.md) |
| Mapping legacy-to-canonical identities, quarantining references, converting `ir.access`/`ir.rule`, credentials, or Enterprise scope | [Identity and access](references/identity-access.md) |

## Operating Rules

1. Inspect the live source installation (Odoo version, installed/custom addons,
   database or API exports) and read any existing migration script on disk
   before naming or executing it.
2. Assign an explicit disposition to every source capability:
   `documentation-only`, `no-op`, `manual`, `blocked`, or `script-needed`. Retain
   all discovered capabilities; never silently drop one.
3. Require an explicit operator-supplied target schema, importer contract, or
   target connection before drafting or running target writes. When none exists,
   complete source inventory, mapping contracts, and blocker reports without
   inventing target endpoints.
4. Mark unverified parity as `unknown`. Stored rows, passing structural checks,
   or completed script runs do not establish Odoo business equivalence.

## Completion Report

Every migration session or slice ends with a structured report in the client
workspace (or response) recording:

1. **Preflight**: Detected source Odoo version, source installation identifier,
   addon profile, target identity, and write branch (`inventory-only`,
   `disposable-rehearsal`, or `approved-cutover`).
2. **Dispositions**: Source evidence and disposition for each inventoried addon,
   model, custom field, file store, credential flow, and live integration.
3. **Verification & Quarantine**: Replays/checks executed (or `not run`),
   quarantined values, and blocked scopes.
4. **Unknowns**: Unverified behaviors or missing target contracts kept explicit.
5. **Cutover Gate Status**: `blocked` unless target readiness, approved cutover,
   verified backup/restore, explicit source/target validation, and source write
   freeze are all confirmed.
