import { describe, expect, test } from 'bun:test';

import {
  BRAZIL_COUNTRY_CODE,
  HIDDEN_CLASS,
  ORDER_TOTAL_BORDER_CLASS,
  websiteSaleTotalRowDecisions,
  type CountryCode,
} from '@odoo/addon-l10n-br-website-sale';

// Ported from odoo-old/addons/l10n_br_website_sale/views/templates.xml:4-16
// (Odoo 20). Odoo evaluates the t-attf-class `add` expressions in QWeb; the
// rewrite evaluates the same expressions in a pure function.

/** The classAdd of each row, keyed by the targeted <tr> name. */
function classAddsByRow(countryCode: CountryCode): Map<string, string> {
  return new Map(
    websiteSaleTotalRowDecisions(countryCode).map((decision) => [decision.row, decision.classAdd]),
  );
}

/** Odoo's values for a company with no country (country_code is False). */
const NOT_BRAZIL: readonly CountryCode[] = ['US', 'br', 'BRA', 'BR ', '', false, null, undefined];

describe('view patch structure (templates.xml:4-16)', () => {
  test('targets the two inherited templates in document order', () => {
    expect(
      websiteSaleTotalRowDecisions('BR').map(({ template, row }) => ({ template, row })),
    ).toEqual([
      { template: 'website_sale.total', row: 'o_order_total_untaxed' },
      { template: 'website_sale.total', row: 'o_order_total' },
      { template: 'website_sale.order_tax_lines', row: 'o_order_total_taxes' },
    ]);
  });

  test('the constants are the ones the XML compares and adds', () => {
    expect(BRAZIL_COUNTRY_CODE).toBe('BR');
    expect(HIDDEN_CLASS).toBe('d-none');
    expect(ORDER_TOTAL_BORDER_CLASS).toBe('border-top');
  });
});

describe('website_sale.total inheritance (templates.xml:4-11)', () => {
  test('a Brazilian company hides the untaxed total and does not border the total', () => {
    const rows = classAddsByRow('BR');
    expect(rows.get('o_order_total_untaxed')).toBe('d-none');
    expect(rows.get('o_order_total')).toBe('');
  });

  test('any other country keeps the untaxed total and borders the total', () => {
    for (const countryCode of NOT_BRAZIL) {
      const rows = classAddsByRow(countryCode);
      expect(rows.get('o_order_total_untaxed')).toBe('');
      expect(rows.get('o_order_total')).toBe('border-top');
    }
  });
});

describe('website_sale.order_tax_lines inheritance (templates.xml:12-16)', () => {
  test('a Brazilian company hides the tax lines', () => {
    expect(classAddsByRow('BR').get('o_order_total_taxes')).toBe('d-none');
  });

  test('any other country keeps the tax lines', () => {
    for (const countryCode of NOT_BRAZIL) {
      expect(classAddsByRow(countryCode).get('o_order_total_taxes')).toBe('');
    }
  });
});
