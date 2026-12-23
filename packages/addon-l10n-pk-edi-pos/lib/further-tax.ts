// The l10n_pk further-tax flag.
// Source: odoo-old/addons/l10n_pk_edi/models/account_tax.py:6-13 at Odoo 20
// commit 67611077d3ee.

import type { PkTaxOrGroup } from './types';

/**
 * `l10n_pk_is_further_tax` of a leaf tax; a `group` tax has no such field, so
 * it never counts as further tax.
 */
export function pkIsFurtherTax(tax: PkTaxOrGroup): boolean {
  return 'isFurtherTax' in tax && tax.isFurtherTax === true;
}
