# Identity and Access Reference

Use this branch for legacy-to-canonical identity mapping, unresolved
references, quarantine handling, access rule conversion, user credentials, and
Enterprise or custom addon scope.

## Core Rules

- **Source-scoped legacy identity**: Identify every source record by
  `(source installation, Odoo model, source record ID)`. Always reserve and
  populate the source-installation discriminator. Merging multiple source
  installations into one target tenant stays `unknown` unless explicitly
  supported by the target contract.
- **No numeric-coincidence matching**: Target records use generated 64-bit
  canonical identities (`BigInt`). Never match or link records across models or
  installations by equal integer IDs (`res.partner`, `res.users`, `ir.actions.*`,
  `res.role`, and other sequences collide independently).
- **Text encoding safety**: Refuse metadata or source strings containing zero
  bytes (`\0`) or unpaired UTF-16 surrogates before PostgreSQL writes. Never
  silently strip or normalize malformed characters into a completed identity.
- **Fail-closed quarantine**: Preserve every missing, ambiguous, duplicate-
  conflicting, or unsupported reference (e.g., unresolved parent, company, or
  currency links) in append-only quarantine with its exact typed source value
  and scope. Block the affected scope or cutover while allowing independent
  valid batches to proceed; never mark a blocked or quarantined item complete in
  a checkpoint.
- **Access rule conversion (`ir.access` / `ir.rule`)**: Odoo mixes model ACL
  operations with Python/domain expressions referencing current user and
  company context. The target does not execute legacy Python/Odoo domains
  unchanged. Convert and test every rule explicitly, or **deny** (`fail closed`).
  When rule scope cannot be established unambiguously, deny more broadly rather
  than grant.
- **Credential preservation**: Imported users retain canonical identity.
  Preserve password hashes and API keys only when secure compatibility with the
  target authentication provider is explicitly verified; otherwise propose a
  password reset or re-login flow requiring operator approval before cutover.
- **Enterprise & custom addon boundary**: Target v1 scope covers Community
  capabilities; Enterprise capabilities sit in a separate v2 scope. Inventory
  all Enterprise and custom addon dependencies and block the affected cutover
  where target support is absent.

## Procedure

1. **Inventory legacy identities.** Record every source model's primary key,
   unique natural keys, cross-model foreign keys, and the source-installation
   discriminator.
   *Completion*: Every in-scope model defines an explicit `(installation, model,
   source_id)` key and target canonical mapping rule.
2. **Resolve or quarantine references.** Resolve foreign keys only through
   verified legacy-to-canonical mappings within the same installation and
   expected target model. Quarantine missing, ambiguous, duplicate-conflicting,
   or malformed values with exact source evidence and block their scopes.
   *Completion*: Zero equal-number guesses exist; all unresolved items are
   quarantined without completed checkpoints.
3. **Convert or deny access rules.** Translate model ACLs and record-rule
   domains into tested target authorization rules. Deny unconverted rules and
   apply broader denial whenever scope is unclear.
   *Completion*: Every rule is verified by a test or explicitly denied; no
   unconverted rule defaults to allow.
4. **Plan credential handling.** Verify whether target authentication supports
   the source hash/key algorithm securely. Where unverified or unsupported,
   document a reset or re-login migration step for operator approval.
   *Completion*: Every credential class has either verified compatibility proof
   or an approved reset/re-login proposal.
5. **Inventory Enterprise and custom addons.** Classify installed Enterprise
   modules, Studio/custom `x_` models or fields, and custom Python addons.
   *Completion*: Every Enterprise or custom dependency has a disposition and
   blocks cutover if unsupported.

## Stop Lines

Stop and escalate when a canonical identity relies on equal numeric IDs, an
unresolved or malformed reference would be silently dropped or marked complete,
an unconverted access rule would grant access, or an Enterprise dependency lacks
target support.
