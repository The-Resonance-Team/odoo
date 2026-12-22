/**
 * VAT regime code mapping.
 * Source: l10n_es/models/account_tax.py:139-141.
 */

/**
 * `_l10n_es_regime_code_aeat`: strips the internal disambiguation suffix
 * (`'11_vf' -> '11'`) to get the raw AEAT value. Odoo returns `False` for an
 * unset code; `null` is this port's `False`.
 */
export function regimeCodeAeat(code: string | null | undefined): string | null {
  return code ? code.split('_')[0]! : null;
}
