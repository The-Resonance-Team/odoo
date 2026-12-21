import { describe, expect, test } from 'bun:test';

import {
  BH_ACCOUNTS,
  BH_COUNTRY_CODE,
  BH_FISCAL_POSITIONS,
  BH_TAG_NAMES,
  BH_TAXES,
  BH_TAX_GROUPS,
  BhDataError,
  bhAccount,
  bhBundleCounts,
  bhTax,
  type BhTaxBundleRow,
} from '@odoo/addon-l10n-bh';

const repartition = (row: BhTaxBundleRow) =>
  row.repartitionLines.map((line) => [
    line.repartitionType,
    line.documentType,
    line.factorPercent,
    line.accountXmlid,
    line.tagNames,
  ]);

const thrown = (run: () => unknown): BhDataError => {
  try {
    run();
  } catch (error) {
    return error as BhDataError;
  }
  throw new Error('expected the call to throw');
};

describe('BH chart bundle (pinned odoo-old 67611077d3ee)', () => {
  test('pins the source census', () => {
    expect(bhBundleCounts()).toEqual({
      accounts: 166,
      taxGroups: 4,
      fiscalPositions: 3,
      taxes: 13,
      repartitionLines: 56,
      tagNames: 18,
      fiscalPositionLinks: 15,
      originalTaxLinks: 3,
    });
  });

  test('accounts keep their xmlid, parent, code and translated name', () => {
    expect(BH_ACCOUNTS).toHaveLength(166);
    expect(BH_ACCOUNTS.filter((row) => row.active)).toHaveLength(137);
    expect(BH_ACCOUNTS.filter((row) => !row.active)).toHaveLength(29);
    expect(bhAccount('bh_group_16')).toEqual({
      xmlid: 'bh_group_16',
      parentXmlid: null,
      active: false,
      name: { en_US: ' VAT', ar: 'ضريبة القيمة المضافة' },
      code: '2009',
      accountType: 'asset_current',
      reconcile: false,
      nonTrade: false,
    });
    expect(bhAccount('bh_account_100201')).toEqual({
      xmlid: 'bh_account_100201',
      parentXmlid: 'bh_group_04',
      active: true,
      name: { en_US: 'Accounts Receivable', ar: 'الحسابات المدينة' },
      code: '100201',
      accountType: 'asset_receivable',
      reconcile: true,
      nonTrade: false,
    });
    expect(bhAccount('bh_account_200904').nonTrade).toBe(true);
  });

  test('every account parent resolves inside the chart', () => {
    const xmlids = new Set(BH_ACCOUNTS.map((row) => row.xmlid));
    expect(xmlids.size).toBe(BH_ACCOUNTS.length);
    for (const row of BH_ACCOUNTS) {
      if (row.parentXmlid !== null) expect(xmlids.has(row.parentXmlid)).toBe(true);
    }
  });

  test('tax groups are the four Bahrain VAT groups', () => {
    expect(BH_TAX_GROUPS).toEqual([
      {
        xmlid: 'bh_tax_group_10',
        name: { en_US: 'VAT 10%', ar: '10% ضريبة' },
        countryCode: BH_COUNTRY_CODE,
      },
      {
        xmlid: 'bh_tax_group_0',
        name: { en_US: 'VAT 0%', ar: '0% ضريبة' },
        countryCode: BH_COUNTRY_CODE,
      },
      {
        xmlid: 'bh_tax_group_exempt',
        name: { en_US: 'VAT Exempt', ar: 'معفاة من ضريبة القيمة المضافة' },
        countryCode: BH_COUNTRY_CODE,
      },
      {
        xmlid: 'bh_tax_group_rc_10',
        name: { en_US: 'Reverse Charge VAT 10%', ar: 'الرسوم العكسية لضريبة القيمة المضافة 10%' },
        countryCode: BH_COUNTRY_CODE,
      },
    ]);
  });

  test('fiscal positions keep their CSV sequence, country and country group', () => {
    expect(BH_FISCAL_POSITIONS).toEqual([
      {
        xmlid: 'fiscal_position_template_dom',
        sequence: 1,
        name: { en_US: 'Bahrain', ar: 'البحرين' },
        autoApply: true,
        vatRequired: false,
        countryCode: 'BH',
        countryGroupXmlid: null,
      },
      {
        xmlid: 'fiscal_position_non_bahrain_gcc',
        sequence: 2,
        name: { en_US: 'Non-Bahrain (GCC)', ar: 'غير البحرين (دول مجلس التعاون الخليجي)' },
        autoApply: true,
        vatRequired: false,
        countryCode: null,
        countryGroupXmlid: 'base.gulf_cooperation_council',
      },
      {
        xmlid: 'fiscal_position_non_bahrain',
        sequence: 3,
        name: { en_US: 'Non-Bahrain', ar: 'غير البحرين' },
        autoApply: true,
        vatRequired: false,
        countryCode: null,
        countryGroupXmlid: null,
      },
    ]);
  });

  test('taxes keep sequence, amount, use, group and line count', () => {
    expect(
      BH_TAXES.map((row) => [
        row.xmlid,
        row.sequence,
        row.amount,
        row.amountType,
        row.typeTaxUse,
        row.taxGroupXmlid,
        row.repartitionLines.length,
      ]),
    ).toEqual([
      ['l10n_bh_sale_vat_10', 1, '10.0', 'percent', 'sale', 'bh_tax_group_10', 4],
      ['l10n_bh_purchase_vat_10', 2, '10.0', 'percent', 'purchase', 'bh_tax_group_10', 4],
      ['l10n_bh_purchase_vat_10_ex_df', 3, '10.0', 'percent', 'purchase', 'bh_tax_group_10', 4],
      ['l10n_bh_purchase_vat_10_ex', 4, '10.0', 'percent', 'purchase', 'bh_tax_group_10', 4],
      ['l10n_bh_sale_vat_0_gcc', 5, '0.0', 'percent', 'sale', 'bh_tax_group_0', 4],
      ['l10n_bh_sale_0', 6, '0.0', 'percent', 'sale', 'bh_tax_group_0', 4],
      ['l10n_bh_purchase_0', 7, '0.0', 'percent', 'purchase', 'bh_tax_group_0', 4],
      ['l10n_bh_sale_0_ex', 8, '0.0', 'percent', 'sale', 'bh_tax_group_0', 4],
      ['l10n_bh_sale_0_EXT', 9, '0.0', 'percent', 'sale', 'bh_tax_group_exempt', 4],
      ['l10n_bh_purchase_0_EXT', 10, '0.0', 'percent', 'purchase', 'bh_tax_group_exempt', 4],
      ['l10n_bh_purchase_10_RC_D', 11, '10.0', 'percent', 'purchase', 'bh_tax_group_10', 6],
      ['l10n_bh_purchase_10_RC', 12, '10.0', 'percent', 'purchase', 'bh_tax_group_rc_10', 6],
      ['l10n_bh_sale_10_RC', 13, '0.0', 'percent', 'sale', 'bh_tax_group_rc_10', 4],
    ]);
    expect(BH_TAXES.every((row) => row.priceInclude === false)).toBe(true);
  });

  test('the 10% sale tax repartition is transcribed line by line', () => {
    expect(repartition(bhTax('l10n_bh_sale_vat_10'))).toEqual([
      ['base', 'invoice', '100', null, ['1(a) B']],
      ['tax', 'invoice', '100', 'bh_account_200902', ['1(a) T']],
      ['base', 'refund', '100', null, ['1(a) B']],
      ['tax', 'refund', '100', 'bh_account_200902', ['1(a) T']],
    ]);
  });

  test('domestic reverse charge keeps its six lines and -100 factors', () => {
    const row = bhTax('l10n_bh_purchase_10_RC_D');
    expect(row.description).toEqual({
      en_US: 'Domestic supplies subject to reverse charge provisions',
      ar: 'التوريدات المحلية الخاضعة لأحكام الرسوم العكسية',
    });
    expect(row.invoiceLabel).toEqual({ en_US: '10% Domestic Reverse Charge' });
    expect(repartition(row)).toEqual([
      ['base', 'invoice', '100', null, ['12 B']],
      ['tax', 'invoice', '100', 'bh_account_200907', ['12 T']],
      ['tax', 'invoice', '-100', 'bh_account_200902', ['12 T']],
      ['base', 'refund', '100', null, ['12 B']],
      ['tax', 'refund', '100', 'bh_account_200907', ['12 T']],
      ['tax', 'refund', '-100', 'bh_account_200902', ['12 T']],
    ]);
  });

  test('the export and GCC taxes map their original taxes and positions', () => {
    expect(bhTax('l10n_bh_sale_0_ex').originalTaxXmlids).toEqual(['l10n_bh_sale_vat_10']);
    expect(bhTax('l10n_bh_sale_0_ex').fiscalPositionXmlids).toEqual([
      'fiscal_position_non_bahrain_gcc',
      'fiscal_position_non_bahrain',
    ]);
    expect(bhTax('l10n_bh_purchase_vat_10_ex').originalTaxXmlids).toEqual([
      'l10n_bh_purchase_vat_10',
    ]);
    expect(bhTax('l10n_bh_sale_vat_0_gcc').originalTaxXmlids).toEqual(['l10n_bh_sale_vat_10']);
    expect(bhTax('l10n_bh_purchase_vat_10_ex_df').fiscalPositionXmlids).toEqual([
      'fiscal_position_non_bahrain_gcc',
      'fiscal_position_non_bahrain',
    ]);
  });

  test('every group, position, original-tax and account reference resolves', () => {
    const groupIds = new Set(BH_TAX_GROUPS.map((row) => row.xmlid));
    const positionIds = new Set(BH_FISCAL_POSITIONS.map((row) => row.xmlid));
    const taxIds = new Set(BH_TAXES.map((row) => row.xmlid));
    const accountIds = new Set(BH_ACCOUNTS.map((row) => row.xmlid));
    for (const row of BH_TAXES) {
      if (row.taxGroupXmlid !== null) expect(groupIds.has(row.taxGroupXmlid)).toBe(true);
      for (const position of row.fiscalPositionXmlids) expect(positionIds.has(position)).toBe(true);
      for (const original of row.originalTaxXmlids) expect(taxIds.has(original)).toBe(true);
      for (const line of row.repartitionLines) {
        if (line.accountXmlid !== null) expect(accountIds.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('the tag inventory is the distinct repartition tag names', () => {
    expect(BH_TAG_NAMES).toEqual([
      '1(a) B',
      '1(a) T',
      '8(a) B',
      '8(a) T',
      '10 B',
      '10 T',
      '9(a) B',
      '9(a) T',
      '2 B',
      '4 B',
      '13 B',
      '5 B',
      '6 B',
      '12 B',
      '12 T',
      '11(a) B',
      '11(a) T',
      '3 B',
    ]);
    const known = new Set(BH_TAG_NAMES);
    for (const row of BH_TAXES) {
      for (const line of row.repartitionLines) {
        for (const tag of line.tagNames) expect(known.has(tag)).toBe(true);
      }
    }
  });

  test('unknown xmlids are typed errors', () => {
    const account = thrown(() => bhAccount('missing'));
    expect(account).toBeInstanceOf(BhDataError);
    expect(account.code).toBe('unknown_account');
    expect(account.message).toBe('unknown_account: missing');
    const tax = thrown(() => bhTax('missing'));
    expect(tax.code).toBe('unknown_tax');
    expect(tax.message).toBe('unknown_tax: missing');
  });
});
