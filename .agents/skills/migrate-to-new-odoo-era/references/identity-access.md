# Identity and access reference

Use this for source identity, legacy-to-canonical mapping, unresolved
references, access conversion, credentials, and Enterprise dependency scope.
Terms come from
[`packages/pkg-db/GLOSSARY.md`](../../../../packages/pkg-db/GLOSSARY.md). No
importer, resolver, or evaluator is implemented by this documentation.

## Rules and evidence

- A **source installation** is an Odoo installation whose records may be
  imported. A **legacy identity** is a source record's Odoo model and record ID
  within that installation. Reserve a source-installation discriminator in every
  legacy mapping now. Support for more than one source installation remains
  unknown; do not assume it.
- A **canonical identity** is the one identity for the same entity across the
  rewrite. Never infer a canonical identity from equal numbers. Action subtype
  IDs, `res.role` versus rewrite `Role`, and other independent sequences can
  coincide; see
  [`docs/adr/0002-canonical-action-identity.md`](../../../../docs/adr/0002-canonical-action-identity.md)
  and [`docs/DIFF.md`](../../../../docs/DIFF.md).
- Preserve an **unresolved reference** as unresolved and quarantine it with its
  source value. Block the affected scope or cutover while safe isolated progress
  continues. Do not guess a target, discard the source value, or collapse two
  source records into one canonical record on a numeric match. No checkpoint may
  record the unresolved item as complete.
- Odoo 20 `ir.access` carries both an ACL operation and a record `domain`
  (`odoo/addons/base/models/ir_access.py:64-86,308-326`; contract map surface
  17). An unconverted access rule denies the affected scope. When the scope
  cannot be established, deny more broadly rather than grant.
- Imported users keep identity. Preserve password and API-key credentials only
  after secure compatibility is verified. Otherwise propose a reset or re-login
  and obtain user approval before cutover. Implementation and status stay
  `unknown`. See the approved target differences in
  [`docs/DIFF.md`](../../../../docs/DIFF.md).
- Enterprise capabilities stay in the independent v2 scope. Inventory their
  dependencies and block the affected cutover when support is absent. Do not
  silently change the Enterprise-v2 scope or label an uninventoried dependency
  supported.

## Procedure

1. **Inventory identities.** Completion: each source model has a legacy
   identity shape that includes the reserved source-installation discriminator,
   and each target has an explicit canonical identity contract.
2. **Resolve or preserve.** Completion: every reference is either resolved with
   recorded evidence or retained with its source value in quarantine. The
   affected scope or cutover is blocked; safe isolated progress may continue, and
   no checkpoint claims an unresolved item is complete. No numeric-equality guess
   remains.
3. **Convert access.** Completion: each rule is converted with a test, or denied;
   an unclear scope denies more broadly, and no converted rule grants by default.
   Denial blocks the affected scope, not the whole run; isolated work may proceed
   without claiming denied scope complete.
4. **Handle credentials.** Completion: credentials are preserved only with
   verified secure compatibility; every other case is a reset or re-login
   proposal awaiting user approval before cutover.
5. **Inventory Enterprise.** Completion: each Enterprise dependency has a
   support disposition, and unsupported dependencies block the affected cutover.

## Stop lines

Stop the slice and escalate when a canonical match rests on equal IDs, an
unresolved reference would be dropped or marked complete in a checkpoint, an
unconverted rule would grant, or an Enterprise dependency is unsupported. Invent
nothing to make a cutover pass.
