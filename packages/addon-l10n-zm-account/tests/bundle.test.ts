import { describe, expect, test } from 'bun:test';

import {
  ZM_ACCOUNTS,
  ZM_COUNTS,
  ZM_FISCAL_POSITIONS,
  ZM_TAG_NAMES,
  ZM_TAXES,
  ZM_TAX_GROUPS,
  type ZmTaxBundleRow,
} from '@odoo/addon-l10n-zm-account';

const tax = (xmlid: string): ZmTaxBundleRow => {
  const found = ZM_TAXES.find((row) => row.xmlid === xmlid);
  if (!found) throw new Error(`missing tax ${xmlid}`);
  return found;
};

describe('ZM bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 129 accounts, 3 groups, 2 positions, 19 taxes, 76 lines, 26 tags', () => {
    expect(ZM_COUNTS).toEqual({
      accountRows: 129,
      taxGroups: 3,
      fiscalPositions: 2,
      taxes: 19,
      repartitionLines: 76,
      tagNames: 26,
      fiscalPositionLinks: 18,
      originalTaxLinks: 6,
    });
    expect(ZM_ACCOUNTS).toHaveLength(129);
    expect(ZM_TAX_GROUPS).toHaveLength(3);
    expect(ZM_FISCAL_POSITIONS).toHaveLength(2);
    expect(ZM_TAXES).toHaveLength(19);
    expect(ZM_TAXES.flatMap((t) => t.repartitionLines)).toHaveLength(76);
    expect(ZM_TAXES.every((t) => t.amountType === 'percent')).toBe(true);
    expect(ZM_TAXES.filter((t) => t.typeTaxUse === 'sale')).toHaveLength(9);
    expect(ZM_TAXES.filter((t) => t.typeTaxUse === 'purchase')).toHaveLength(10);
  });

  test('tax groups are the three ZM VAT groups', () => {
    expect(ZM_TAX_GROUPS).toEqual([
      { xmlid: 'zm_tax_group_0', name: { en_US: 'VAT 0%' }, countryCode: 'ZM' },
      { xmlid: 'zm_tax_group_16', name: { en_US: 'VAT 16%' }, countryCode: 'ZM' },
      { xmlid: 'zm_tax_group_16_wh', name: { en_US: 'Withholding VAT' }, countryCode: 'ZM' },
    ]);
  });

  test('fiscal positions: National applies to ZM, International has no country', () => {
    expect(ZM_FISCAL_POSITIONS).toEqual([
      {
        xmlid: 'zm_fiscal_position_template_national',
        sequence: 1,
        name: { en_US: 'National' },
        autoApply: true,
        vatRequired: null,
        active: null,
        countryCode: 'ZM',
      },
      {
        xmlid: 'zm_fiscal_position_template_international',
        sequence: 2,
        name: { en_US: 'International' },
        autoApply: true,
        vatRequired: null,
        active: null,
        countryCode: null,
      },
    ]);
  });

  test('every bundle reference resolves', () => {
    const accountXmlids = new Set(ZM_ACCOUNTS.map((a) => a.xmlid));
    const taxXmlids = new Set(ZM_TAXES.map((t) => t.xmlid));
    const groupXmlids = new Set(ZM_TAX_GROUPS.map((g) => g.xmlid));
    const positionXmlids = new Set(ZM_FISCAL_POSITIONS.map((f) => f.xmlid));
    for (const account of ZM_ACCOUNTS) {
      if (account.parentXmlid) expect(accountXmlids.has(account.parentXmlid)).toBe(true);
    }
    for (const t of ZM_TAXES) {
      if (t.taxGroupXmlid) expect(groupXmlids.has(t.taxGroupXmlid)).toBe(true);
      if (t.cashBasisTransitionAccountXmlid) {
        expect(accountXmlids.has(t.cashBasisTransitionAccountXmlid)).toBe(true);
      }
      for (const fp of t.fiscalPositionXmlids) expect(positionXmlids.has(fp)).toBe(true);
      for (const original of t.originalTaxXmlids) expect(taxXmlids.has(original)).toBe(true);
      for (const line of t.repartitionLines) {
        if (line.accountXmlid) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
        for (const tag of line.tagNames) expect(ZM_TAG_NAMES).toContain(tag);
      }
    }
  });

  test('standard sale tax: 16%, group 16, national position, tagged repartition', () => {
    const t = tax('zm_tax_sale_16');
    expect(t.name).toEqual({ en_US: '16%' });
    expect(t.description).toEqual({ en_US: 'Standard Rate' });
    expect(t.invoiceLabel).toEqual({ en_US: '16%' });
    expect(t.amount).toBe('16.0');
    expect(t.taxGroupXmlid).toBe('zm_tax_group_16');
    expect(t.typeTaxUse).toBe('sale');
    expect(t.active).toBeNull();
    expect(t.taxExigibility).toBeNull();
    expect(t.fiscalPositionXmlids).toEqual(['zm_fiscal_position_template_national']);
    expect(t.includeBaseAmount).toBe(false);
    expect(t.repartitionLines).toEqual([
      {
        repartitionType: 'base',
        documentType: 'invoice',
        factorPercent: '100',
        useInTaxClosing: null,
        tagNames: ['zm_vat_08_no_vat'],
        accountXmlid: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'invoice',
        factorPercent: '100',
        useInTaxClosing: null,
        tagNames: ['zm_vat_08_vat'],
        accountXmlid: 'zm_account_9500000',
      },
      {
        repartitionType: 'base',
        documentType: 'refund',
        factorPercent: '100',
        useInTaxClosing: null,
        tagNames: ['zm_vat_08_no_vat'],
        accountXmlid: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'refund',
        factorPercent: '100',
        useInTaxClosing: null,
        tagNames: ['zm_vat_08_vat'],
        accountXmlid: 'zm_account_9500000',
      },
    ]);
  });

  test('withholding sale tax is negative, on payment, with a cash-basis account', () => {
    const t = tax('zm_tax_sale_16_witholding');
    expect(t.amount).toBe('-16.0');
    expect(t.taxGroupXmlid).toBe('zm_tax_group_16_wh');
    expect(t.taxExigibility).toBe('on_payment');
    expect(t.cashBasisTransitionAccountXmlid).toBe('zm_account_8300002');
    expect(t.priceIncludeOverride).toBe('tax_excluded');
    expect(t.fiscalPositionXmlids).toEqual([]);
    expect(
      t.repartitionLines.map((l) => [
        l.repartitionType,
        l.documentType,
        l.tagNames,
        l.accountXmlid,
      ]),
    ).toEqual([
      ['base', 'invoice', [], null],
      ['tax', 'invoice', ['zm_vat_44_vat'], 'zm_account_8300001'],
      ['base', 'refund', ['zm_vat_08_no_vat'], null],
      ['tax', 'refund', ['zm_vat_44_vat'], 'zm_account_8300001'],
    ]);
  });

  test('only the nine explicitly inactive taxes carry active=false', () => {
    expect(ZM_TAXES.filter((t) => t.active === false).map((t) => t.xmlid)).toEqual([
      'zm_tax_sale_0_disposal',
      'zm_tax_sale_0_export',
      'zm_tax_sale_0_exempt',
      'zm_tax_sale_0_export_exempt',
      'zm_tax_purchase_16_capex',
      'zm_tax_purchase_0_exempt',
      'zm_tax_purchase_0_import_exempt',
      'zm_tax_purchase_0_nondeductible',
      'zm_tax_purchase_0_unregistered',
    ]);
    expect(ZM_TAXES.filter((t) => t.active === null)).toHaveLength(10);
  });

  test('replacement taxes link their original tax', () => {
    expect(
      ZM_TAXES.filter((t) => t.originalTaxXmlids.length > 0).map((t) => [
        t.xmlid,
        t.originalTaxXmlids,
      ]),
    ).toEqual([
      ['zm_tax_sale_0_export_standard', ['zm_tax_sale_16']],
      ['zm_tax_sale_0_export', ['zm_tax_sale_0']],
      ['zm_tax_sale_0_export_exempt', ['zm_tax_sale_0_exempt']],
      ['zm_tax_purchase_16_import_standard', ['zm_tax_purchase_16']],
      ['zm_tax_purchase_0_import', ['zm_tax_purchase_0']],
      ['zm_tax_purchase_0_import_exempt', ['zm_tax_purchase_0_exempt']],
    ]);
  });

  test('tag names are exactly the tags on repartition lines', () => {
    const distinct = new Set(
      ZM_TAXES.flatMap((t) => t.repartitionLines.flatMap((l) => l.tagNames)),
    );
    expect([...distinct].sort()).toEqual([...ZM_TAG_NAMES].sort());
    expect(ZM_TAG_NAMES).toHaveLength(26);
  });
});
