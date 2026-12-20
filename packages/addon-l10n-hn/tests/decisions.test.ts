import { describe, expect, test } from 'bun:test';

import {
  HN_ACCOUNTS,
  HN_TAXES,
  HnTemplateError,
  assertHnDefaultTaxTypes,
  hnExpectedTaxGroupXmlid,
  hnTaxPriceInclude,
  hnUseInTaxClosing,
  internalGroupOf,
} from '@odoo/addon-l10n-hn';

const sale = HN_TAXES.find((row) => row.xmlid === 'impuestos_plantilla_isv_por_pagar');
const purchase = HN_TAXES.find((row) => row.xmlid === 'impuestos_plantilla_isv_por_cobrar');
if (!sale || !purchase) throw new Error('HN bundle lost a tax');
const accountTypeByXmlid = new Map(HN_ACCOUNTS.map((row) => [row.xmlid, row.accountType]));

const typeOf = (xmlid: string | null): string | null =>
  xmlid === null ? null : (accountTypeByXmlid.get(xmlid) ?? null);

describe('internalGroupOf (account_account.py:716-722)', () => {
  test('keeps the segment before the first underscore', () => {
    expect(internalGroupOf('asset_receivable')).toBe('asset');
    expect(internalGroupOf('liability_payable')).toBe('liability');
    expect(internalGroupOf('income_other')).toBe('income');
    expect(internalGroupOf('expense')).toBe('expense');
    expect(internalGroupOf('off_balance')).toBe('off');
  });
});

describe('hnTaxPriceInclude (account_tax.py:313-320, :908-922)', () => {
  test('the sale ISV tax is price included by its override', () => {
    expect(hnTaxPriceInclude(sale)).toBe(true);
    expect(hnTaxPriceInclude(sale, 'tax_excluded')).toBe(true);
  });

  test('the purchase ISV tax follows the company default', () => {
    expect(hnTaxPriceInclude(purchase)).toBe(false);
    expect(hnTaxPriceInclude(purchase, 'tax_included')).toBe(true);
  });

  test('an explicit tax_excluded override beats a tax_included company default', () => {
    const forcedExcluded = { ...purchase, priceIncludeOverride: 'tax_excluded' };
    expect(hnTaxPriceInclude(forcedExcluded, 'tax_included')).toBe(false);
  });
});

describe('hnExpectedTaxGroupXmlid (account_tax.py:289-304)', () => {
  test('keeps the CSV group', () => {
    expect(hnExpectedTaxGroupXmlid(sale)).toBe('tax_group_iva_15');
    expect(hnExpectedTaxGroupXmlid(purchase)).toBe('tax_group_iva_15');
  });

  test('falls back to the first country group, then to none', () => {
    const withoutGroup = { ...sale, taxGroupXmlid: null };
    expect(hnExpectedTaxGroupXmlid(withoutGroup)).toBe('tax_group_iva_15');
    expect(hnExpectedTaxGroupXmlid(withoutGroup, [])).toBeNull();
  });
});

describe('hnUseInTaxClosing (account_tax.py:5255-5262)', () => {
  test('only the tax lines with a non income/expense account are used', () => {
    const values = HN_TAXES.flatMap((tax) =>
      tax.repartitionLines.map((line) => hnUseInTaxClosing(line, typeOf(line.accountXmlid))),
    );
    expect(values).toEqual([false, true, false, true, false, true, false, true]);
  });

  test('an explicit CSV value wins over the compute', () => {
    const baseInvoice = purchase.repartitionLines[0];
    if (!baseInvoice) throw new Error('HN bundle lost a repartition line');
    expect(hnUseInTaxClosing({ ...baseInvoice, useInTaxClosing: true }, null)).toBe(true);
    const taxLine = purchase.repartitionLines[1];
    if (!taxLine) throw new Error('HN bundle lost a repartition line');
    expect(hnUseInTaxClosing({ ...taxLine, useInTaxClosing: false }, 'asset_current')).toBe(false);
  });

  test('a missing account or an income/expense account is not used', () => {
    const taxLine = purchase.repartitionLines[1];
    if (!taxLine) throw new Error('HN bundle lost a repartition line');
    expect(hnUseInTaxClosing(taxLine, null)).toBe(false);
    expect(hnUseInTaxClosing(taxLine, 'income')).toBe(false);
    expect(hnUseInTaxClosing(taxLine, 'expense')).toBe(false);
    expect(hnUseInTaxClosing(taxLine, 'asset_current')).toBe(true);
  });
});

describe('assertHnDefaultTaxTypes (company.py:455-460)', () => {
  test('the HN default pair is valid', () => {
    expect(() => assertHnDefaultTaxTypes(sale, purchase)).not.toThrow();
    expect(() => assertHnDefaultTaxTypes(null, null)).not.toThrow();
  });

  test('a swapped or wrong tax type is refused', () => {
    const swapped = (() => {
      try {
        assertHnDefaultTaxTypes(purchase, sale);
      } catch (error) {
        return error as HnTemplateError;
      }
      throw new Error('expected the check to throw');
    })();
    expect(swapped).toBeInstanceOf(HnTemplateError);
    expect(swapped.code).toBe('default_tax_type_mismatch');
    expect(swapped.message).toContain('sale');
    expect(() => assertHnDefaultTaxTypes(null, sale)).toThrow('purchase');
  });
});
