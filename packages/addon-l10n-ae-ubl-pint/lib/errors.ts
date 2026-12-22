// The `frozendict` payloads of the _l10n_ae_pint_get_errors methods
// (account_move.py:156-206, account_move_line.py:64-80, res_partner.py:26-47).
// Odoo keys are error_code; the rewrite uses camelCase like the other addons.

export type AeErrorLevel = 'danger' | 'warning' | 'info';

export interface AeError {
  readonly message: string;
  readonly errorCode: string;
  readonly level: AeErrorLevel;
}
