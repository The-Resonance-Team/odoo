// Shared Odoo 20 selections and plain input shapes for the LATAM check ports.
// The account selections are re-exported through addon-account's entry point
// rather than redeclared (packages/README.md: import other packages only
// through their root entry).
//
// Source: odoo-old/addons/l10n_latam_check/models/l10n_latam_check.py and the
// account models this addon extends (Odoo 20 @ 67611077d3ee).

export type {
  AccountType,
  JournalType,
  MoveState,
  PaymentState,
  PaymentType,
} from '@odoo/addon-account';

/** The `account.payment.method` codes this addon defines (data/account_payment_method_data.xml). */
export type CheckPaymentMethodCode =
  | 'own_checks'
  | 'new_third_party_checks'
  | 'in_third_party_checks'
  | 'out_third_party_checks'
  | 'return_third_party_checks';

/** The `check_subtype` argument of `_is_latam_check_payment` (account_payment.py:53-60). */
export type CheckSubtype = 'new_check' | 'move_check';

/** The `l10n_latam.check.issue_state` selection (l10n_latam_check.py:50-57). */
export type CheckIssueState = 'handed' | 'debited' | 'voided';

/** An Odoo domain: one [field, operator, value] leaf per entry. */
export type Domain = readonly (readonly [field: string, operator: string, value: unknown])[];
