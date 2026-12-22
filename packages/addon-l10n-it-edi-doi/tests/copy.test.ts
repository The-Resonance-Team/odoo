import { describe, expect, test } from 'bun:test';
import { copyDeclarationValues } from '@odoo/addon-l10n-it-edi-doi';

describe('copy defaults', () => {
  // account_move.py:153-164 and sale_order.py:138-146.
  test('the declaration and fiscal position are kept without warnings', () => {
    const values = { l10n_it_edi_doi_id: 100, fiscal_position_id: 9, partner_id: 20 };
    expect(copyDeclarationValues(values, [])).toEqual(values);
  });

  test('both are dropped with warnings', () => {
    expect(
      copyDeclarationValues({ l10n_it_edi_doi_id: 100, fiscal_position_id: 9 }, ['warning']),
    ).toEqual({});
  });
});
