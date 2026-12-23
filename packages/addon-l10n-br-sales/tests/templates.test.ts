// Odoo 20 source: odoo-old/addons/l10n_br_sales/models/sale_order.py:9-15 and
// the sale super methods at odoo-old/addons/sale/models/sale_order.py:2439-2454.
import { describe, expect, test } from 'bun:test';

import { isBrazilCompany, portalContentViewName, taxTotalsViewName } from '../index';

// Odoo False (no country), the empty code, another country and non-canonical
// spellings of Brazil's code.
const NOT_BRAZIL = ['US', 'br', 'BRA', '', null, undefined] as const;

describe('isBrazilCompany (sale_order.py:11 and :15)', () => {
  test('the exact country code BR is Brazil', () => {
    expect(isBrazilCompany('BR')).toBe(true);
  });

  test('other codes, the empty code and Odoo False are not Brazil', () => {
    for (const code of NOT_BRAZIL) {
      expect(isBrazilCompany(code)).toBe(false);
    }
  });
});

describe('portalContentViewName (_get_name_portal_content_view, sale_order.py:9-11)', () => {
  test('a Brazilian company uses the Brazil portal content view', () => {
    expect(portalContentViewName('BR')).toBe('l10n_br_sales.sale_order_portal_content_brazil');
  });

  test('any other company keeps sale.sale_order_portal_content', () => {
    for (const code of NOT_BRAZIL) {
      expect(portalContentViewName(code)).toBe('sale.sale_order_portal_content');
    }
  });
});

describe('taxTotalsViewName (_get_name_tax_totals_view, sale_order.py:13-15)', () => {
  test('a Brazilian company uses the Brazil tax totals view', () => {
    expect(taxTotalsViewName('BR')).toBe('l10n_br_sales.document_tax_totals_brazil');
  });

  test('any other company keeps sale.document_tax_totals', () => {
    for (const code of NOT_BRAZIL) {
      expect(taxTotalsViewName(code)).toBe('sale.document_tax_totals');
    }
  });
});
