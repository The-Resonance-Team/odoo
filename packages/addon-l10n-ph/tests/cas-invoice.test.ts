import { describe, expect, test } from 'bun:test';

import {
  PH_CAS_INVOICE_REPORT,
  PH_CAS_TAX_GROUP_XMLIDS,
  phCasInvoiceValues,
  phCasTaxGroupIds,
  phInvoiceReportName,
  type PhCasInvoiceInput,
  type PhTaxGroupTotals,
} from '@odoo/addon-l10n-ph';

const GROUP_IDS = { vatable: 1, zero_rated: 2, vat_exempt: 3, percentage_tax: 4 } as const;

const group = (
  id: number | false,
  base: number,
  tax = 0,
  display: number | false = base,
): PhTaxGroupTotals => ({
  id,
  base_amount_currency: base,
  display_base_amount_currency: display,
  tax_amount_currency: tax,
});

const input = (overrides: Partial<PhCasInvoiceInput>): PhCasInvoiceInput => ({
  taxTotals: { subtotals: [{ tax_groups: [] }] },
  taxGroupIds: GROUP_IDS,
  isVatRegistered: true,
  withholdingTotalAmountCurrency: 0,
  ...overrides,
});

const totals = (...groups: PhTaxGroupTotals[]) => ({ subtotals: [{ tax_groups: groups }] });

describe('phCasTaxGroupIds (_l10n_ph_cas_get_tax_groups)', () => {
  test('resolves the four xmlids in order and falls back to false', () => {
    expect(
      phCasTaxGroupIds((xmlid) => (xmlid === PH_CAS_TAX_GROUP_XMLIDS.vatable ? 7 : false)),
    ).toEqual({
      vatable: 7,
      zero_rated: false,
      vat_exempt: false,
      percentage_tax: false,
    });
  });
});

describe('phCasInvoiceValues (_l10n_ph_cas_get_invoice_report_values)', () => {
  test('a VATable-only invoice is "mixed": only exempt and zero-rated are classified alone', () => {
    const values = phCasInvoiceValues(input({ taxTotals: totals(group(1, 100, 12)) }));
    expect(values.category).toBe('mixed');
    expect(values.has_vat).toBe(true);
    expect(values.vatable_base).toBe(100);
    expect(values.vatable_tax).toBe(12);
  });

  test('VAT-exempt only', () => {
    const values = phCasInvoiceValues(input({ taxTotals: totals(group(3, 50)) }));
    expect(values.category).toBe('vat_exempt');
    expect(values.has_vat).toBe(false);
    expect(values.vat_exempt_base).toBe(50);
  });

  test('zero-rated only', () => {
    const values = phCasInvoiceValues(input({ taxTotals: totals(group(2, 80)) }));
    expect(values.category).toBe('zero_rated');
    expect(values.zero_rated_base).toBe(80);
  });

  test('VATable plus zero-rated is mixed', () => {
    const values = phCasInvoiceValues(
      input({ taxTotals: totals(group(1, 100, 12), group(2, 80)) }),
    );
    expect(values.category).toBe('mixed');
    expect(values.vatable_base).toBe(100);
    expect(values.zero_rated_base).toBe(80);
  });

  test('a percentage tax group contributes its base but is not a present group', () => {
    const values = phCasInvoiceValues(input({ taxTotals: totals(group(4, 40)) }));
    expect(values.percentage_tax_base).toBe(40);
    expect(values.category).toBe('mixed');
  });

  test('a non-VAT company is non_vat whatever the groups', () => {
    const values = phCasInvoiceValues(
      input({ taxTotals: totals(group(1, 100, 12), group(3, 50)), isVatRegistered: false }),
    );
    expect(values.category).toBe('non_vat');
    expect(values.has_vat).toBe(true);
  });

  test('each subtotal adds up and a false display base falls back to the base', () => {
    const values = phCasInvoiceValues(
      input({
        taxTotals: {
          subtotals: [
            { tax_groups: [group(1, 100, 12, false)] },
            { tax_groups: [group(1, 50, 6, 40), group(3, 25)] },
          ],
        },
      }),
    );
    expect(values.vatable_base).toBe(140);
    expect(values.vatable_tax).toBe(18);
    expect(values.vat_exempt_base).toBe(25);
  });

  test('carries the withholding amount and tolerates empty totals', () => {
    const values = phCasInvoiceValues(
      input({ taxTotals: null, withholdingTotalAmountCurrency: -9.5 }),
    );
    expect(values.withholding_tax).toBe(-9.5);
    expect(values).toMatchObject({
      vatable_base: 0,
      vatable_tax: 0,
      zero_rated_base: 0,
      vat_exempt_base: 0,
      percentage_tax_base: 0,
      category: 'mixed',
      has_vat: false,
    });
  });
});

describe('phInvoiceReportName (_get_name_invoice_report)', () => {
  test('a PH customer invoice with every CAS group uses the CAS report', () => {
    expect(
      phInvoiceReportName({
        moveType: 'out_invoice',
        fiscalCountryCode: 'PH',
        taxGroupIds: GROUP_IDS,
      }),
    ).toBe(PH_CAS_INVOICE_REPORT);
  });

  test('defers to the standard report otherwise', () => {
    expect(
      phInvoiceReportName({
        moveType: 'out_refund',
        fiscalCountryCode: 'PH',
        taxGroupIds: GROUP_IDS,
      }),
    ).toBeNull();
    expect(
      phInvoiceReportName({
        moveType: 'out_invoice',
        fiscalCountryCode: 'US',
        taxGroupIds: GROUP_IDS,
      }),
    ).toBeNull();
    expect(
      phInvoiceReportName({
        moveType: 'out_invoice',
        fiscalCountryCode: 'PH',
        taxGroupIds: { ...GROUP_IDS, vat_exempt: false },
      }),
    ).toBeNull();
  });
});
