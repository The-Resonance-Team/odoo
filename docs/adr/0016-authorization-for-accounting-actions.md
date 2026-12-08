# Authorization for accounting actions

Odoo gates accounting actions with `res.groups` and record rules: five
accounting groups with a documented hierarchy
(`account/security/account_security.xml:9-34`) and `ir.rule` domains applied by
the ORM. The rewrite has no sessions, users or access evaluator yet; the access
evaluator is a planned contract (`docs/CONTRACT-MAP.md`, row 17, status
`unknown`). Posting was deferred in Wave 2 until this model existed (#150), and
this ADR settles only the part posting needs.

## Decision

- **Principal.** Every authorized operation runs for a `Principal`:
  `{ userId, companyIds, capabilities }`. It is supplied by the caller; this
  decision does not define login, sessions or credentials.
- **Capabilities, not groups.** The policy speaks in named capabilities, and
  roles are only labels mapped to them. The initial capabilities are
  `accounting.createInvoice`, `accounting.readLedger`, `accounting.postEntry`,
  `accounting.registerPayment`, `accounting.reverseEntry`,
  `accounting.resetToDraft`, `accounting.lockDates` and
  `accounting.manageSettings`.
- **Odoo mapping.** `group_account_invoice` grants `createInvoice` and
  `registerPayment`; `group_account_readonly` grants `readLedger`;
  `group_account_user` adds `postEntry`; `group_account_manager` adds
  `reverseEntry`, `resetToDraft`, `lockDates` and `manageSettings`. The mapping
  is data in the policy package, checked by a test, not hard-coded branches.
- **Enforcement point.** A new pure `pkg-access` package holds the policy as
  fail-closed functions returning an explicit decision; only the `apps/api`
  service layer calls it. The database and the ORM-level code do not enforce
  authorization.
- **Company scope.** A move is reachable only when its company is in
  `principal.companyIds`; an empty list denies everything. This replaces
  Odoo's record rules at the application layer.
- **Posted moves are immutable.** A posted move can only be reversed or reset
  to draft, and only with the matching capability. Every other edit is
  rejected.
- **No database row-level security** in this phase.

## Considered options

- **Capability policy in a pure package (selected):** testable without a
  database, maps cleanly from Odoo's groups, and keeps one enforcement point.
- **Port Odoo's groups and `ir.rule` domains literally:** closest to Odoo, but
  the rewrite has no ORM record-rule layer and the evaluator is unbuilt; it
  would also make every new action wait for the full auth track.
- **PostgreSQL row-level security:** strong isolation, but it puts authorization
  in the database and needs per-tenant policies; rejected for this phase.

## Consequences

- This is an intentional difference from Odoo: authorization lives in the
  service layer, not in the database, and there are no `ir.rule` domains.
- Fail closed: an unknown capability, a missing company or a malformed
  principal denies the action.
- Unknown until later tickets: the session and credential flow, Odoo's exact
  per-action group semantics, superuser and multi-company bypass behavior, and
  whether RLS is ever needed.
- Follow-up tickets: the `pkg-access` policy and the posting state machine
  that consumes it.