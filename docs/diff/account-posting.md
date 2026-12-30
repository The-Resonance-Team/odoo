# Account posting behavior

The `account.move` posting state machine and the authorization decision that
guards it. The pure machine lives in
`packages/addon-account/lib/posting-state.ts` and is exported from
`@odoo/addon-account`; the policy wiring lives in
`apps/api/src/account-posting/account-posting.service.ts`. Odoo references are
to the pinned `odoo-old` 20.0 checkout at commit `67611077d3ee`
(`odoo/addons/account/models/account_move.py` unless stated otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a running
Odoo.

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Post (draft -> posted) | `_post` (`:6218`), `action_post` (`:6920`) | `planMoveTransition({ action: 'post' })` in `lib/posting-state.ts`, wired by `AccountPostingService.plan` | **Partially ported**: the state change and the `accounting.postEntry` check. Odoo also validates invoice fields and the draft state (`:6305-6307`), adjusts the date for lock dates, creates analytic lines, writes `state`/`posted_before`, assigns the sequence through the name compute, reconciles and updates partner ranks. Evidence: `packages/addon-account/tests/posting-state.test.ts` and `apps/api/src/account-posting/account-posting.service.test.ts`. Unknown: everything except the state and the authorization decision. |
| Reset to draft (posted -> draft, cancel -> draft) | `button_draft` (`:7019`) | `planMoveTransition({ action: 'resetToDraft' })`, wired to `accounting.resetToDraft` | **Partially ported**. Odoo accepts posted and cancelled moves (`:7020-7021`), refuses a move needing a cancel request, a hash-locked move and an exchange-difference move (`:7023-7025`, `_check_draftable` `:7140`), deletes analytic lines, reverses stock valuation, writes `state = 'draft'` and detaches attachments. The rewrite ports only the state change and the capability check. Unknown: the hash, exchange-difference and cancel-request guards, analytic/stock/attachment side effects. |
| Cancel (draft -> cancel, posted -> cancel) | `button_cancel` (`:7169`) | `planMoveTransition({ action: 'cancel' })`, wired to `accounting.resetToDraft` for a posted move and `accounting.postEntry` for a draft | **Partially ported**. Odoo resets a posted move to draft first (`:7171-7174`), then requires draft (`:7177`), removes reconciliations, cancels payments and writes `auto_post = 'no'`, `state = 'cancel'`. The rewrite models posted -> cancel as one transition; the capability mapping is a rewrite decision (see below). Unknown: payment state, reconciliation removal, `auto_post`, and Odoo's exact group requirement for cancelling a draft. |
| Reverse (posted -> new draft reversal) | `_reverse_moves` (`:5938`), `TYPE_REVERSE_MAP` (`:66-74`) | `planMoveTransition({ action: 'reverse' })` and `reverseMoveType` in `lib/posting-state.ts`, wired to `accounting.reverseEntry` | **Partially ported**: the plan keeps the original posted and creates a draft reversal, and the move-type map is ported. Odoo also copies the move with `reversed_entry_id`, partner and tax mode, negates every line balance and amount currency (with storno handling), and reconciles and posts the reversal when `cancel=True`. Unknown: line negation, copy defaults, reconciliation, posting the reversal, exchange differences and cash-basis entries. |
| Immutable posted move | `write` (`:4024-4112`): `_is_readonly` (`:3090-3091`) is true for cancelled moves; posted moves reject changes to the accounting fields (`:4032-4040`, `:4088-4096`); hash fields and lock dates are checked too; `unlink` (`:4229`) refuses deleting posted entries | `checkMoveEdit` in `lib/posting-state.ts`, reused by `web.writes.account-move.guards.ts` | **Partially ported, intentionally stricter**: every non-empty field edit of a posted or cancelled move is rejected across generic `write`, `web_save`, `unlink` and `web_unlink`; a draft move is editable and an empty write is a no-op. Relation commands touching a line whose OLD parent is posted/cancelled are rejected even when the target new parent is draft; missing records fail closed. Evidence: `packages/addon-account/tests/posting-state.test.ts` and `apps/api/src/web/web.writes.account-move.hardening.policy.spec.ts` (transactional fake delegates, not real PostgreSQL semantics). Odoo still accepts non-accounting fields on a posted move and applies record rules; the rewrite does not (ADR 0016). |
| Authorization | Odoo accounting groups and `ir.rule` domains (ADR 0016) | `pkg-access` policy called by `AccountPostingService`; the pure transition only consumes the decision | **Intentional difference** (ADR 0016): enforce in the `apps/api` service layer with capabilities and company scope, not with Odoo groups or record rules. `addon-account` does not import `pkg-access`. Evidence: `apps/api/src/account-posting/account-posting.service.test.ts`. |

## Intentional differences

- Authorization lives in the `apps/api` service layer with capabilities and
  an explicit company scope, not in Odoo groups and `ir.rule` domains, and
  there is no database row-level security in this phase (ADR 0016). A denied
  decision becomes `not_authorized`; the reason code stays in `pkg-access`.
- A posted move is fully immutable in the rewrite: any changed field is
  rejected, while Odoo's `write` only rejects its accounting-field list and
  still permits other writes (subject to hash and lock-date checks). The
  generic web write/unlink paths and the `line_ids` relation engine call the
  public `checkMoveEdit` policy directly rather than duplicating state rules.
  Unknown: exact Odoo behavior for hash-protected and lock-dated moves.
- `addon-account` never imports `pkg-access`: the transition takes an
  already-computed decision, structurally the `AccessDecision`.
- Reverse is planned only from a posted move in this slice. Odoo's
  `_reverse_moves` has no state guard of its own; its callers decide.
- Cancelling a posted move is one transition requiring
  `accounting.resetToDraft`, mirroring Odoo's reset-then-cancel. Cancelling a
  draft requires `accounting.postEntry`. This mapping is a rewrite decision,
  not a verified Odoo group mapping.

## Unknowns

- **Sequence assignment**: the posting name compute and the locked database
  increment are not ported; the caller must assign the move name.
- **Lock dates**: the pure lock-date helpers exist but posting does not consult
  them and does not adjust the accounting date; Odoo does in `_post` and
  `write`.
- **Reversal nuances**: line copy and negation, storno, reconciliation with the
  original, posting the reversal, exchange differences and cash-basis entries.
- **Hash-protected and audit-trail moves**: `inalterable_hash`,
  `restrict_mode_hash_table` and the audit trail are not modeled.
- **Payment and reconciliation side effects** of cancelling and resetting.
- **Odoo's exact per-action group semantics**: the ADR leaves them unknown;
  the capability mapping above is the rewrite's current choice.
