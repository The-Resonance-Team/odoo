// account.account defaults of the Belgium chart template.
//
// Source: odoo-old/addons/l10n_be/models/template_be.py:100-124
// (Odoo 20 @ 67611077d3ee).
import type { BeTemplateDefaultValue, BeTemplateFieldValues } from './template-types';

const account = (xmlid: string): BeTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});

/**
 * account.account defaults: template_be.py:100-124. Depreciation and stock
 * counterpart accounts for the fixed-asset accounts, plus the stock
 * valuation links of a300.
 */
export function beAccountDefaults(): Readonly<Record<string, BeTemplateFieldValues>> {
  return {
    a215000: {
      asset_depreciation_account_id: account('a215009'),
      asset_expense_account_id: account('a6301'),
    },
    a221000: {
      asset_depreciation_account_id: account('a221009'),
      asset_expense_account_id: account('a6302'),
    },
    a222000: {
      asset_depreciation_account_id: account('a222009'),
      asset_expense_account_id: account('a6302'),
    },
    a223000: {
      asset_depreciation_account_id: account('a223009'),
      asset_expense_account_id: account('a6302'),
    },
    a230000: {
      asset_depreciation_account_id: account('a230009'),
      asset_expense_account_id: account('a6302'),
    },
    a240000: {
      asset_depreciation_account_id: account('a240009'),
      asset_expense_account_id: account('a6302'),
    },
    a241000: {
      asset_depreciation_account_id: account('a241009'),
      asset_expense_account_id: account('a6302'),
    },
    a241001: {
      asset_depreciation_account_id: account('a241009'),
      asset_expense_account_id: account('a6302'),
    },
    a241100: {
      asset_depreciation_account_id: account('a241109'),
      asset_expense_account_id: account('a6302'),
    },
    a241101: {
      asset_depreciation_account_id: account('a241109'),
      asset_expense_account_id: account('a6302'),
    },
    a241200: {
      asset_depreciation_account_id: account('a241209'),
      asset_expense_account_id: account('a6302'),
    },
    a241201: {
      asset_depreciation_account_id: account('a241209'),
      asset_expense_account_id: account('a6302'),
    },
    a241300: {
      asset_depreciation_account_id: account('a241309'),
      asset_expense_account_id: account('a6302'),
    },
    a241301: {
      asset_depreciation_account_id: account('a241309'),
      asset_expense_account_id: account('a6302'),
    },
    a241400: {
      asset_depreciation_account_id: account('a241409'),
      asset_expense_account_id: account('a6302'),
    },
    a241401: {
      asset_depreciation_account_id: account('a241409'),
      asset_expense_account_id: account('a6302'),
    },
    a252000: {
      asset_depreciation_account_id: account('a252009'),
      asset_expense_account_id: account('a6302'),
    },
    a252100: {
      asset_depreciation_account_id: account('a252109'),
      asset_expense_account_id: account('a6302'),
    },
    a252200: {
      asset_depreciation_account_id: account('a252209'),
      asset_expense_account_id: account('a6302'),
    },
    a252300: {
      asset_depreciation_account_id: account('a252309'),
      asset_expense_account_id: account('a6302'),
    },
    a252400: {
      asset_depreciation_account_id: account('a252409'),
      asset_expense_account_id: account('a6302'),
    },
    a300: {
      account_stock_expense_id: account('a600'),
      account_stock_variation_id: account('a6090'),
    },
  };
}
