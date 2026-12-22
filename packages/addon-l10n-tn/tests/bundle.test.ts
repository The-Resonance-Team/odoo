import { describe, expect, test } from 'bun:test';

import {
  TN_ACCOUNTS,
  TN_COUNTS,
  TN_FISCAL_POSITIONS,
  TN_TAG_NAMES,
  TN_TAXES,
  TN_TAX_GROUPS,
  TnDataError,
  tnTaxAccountClosure,
} from '@odoo/addon-l10n-tn';

describe('TN bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 450 accounts, 9 groups, 3 positions, 29 taxes, 116 lines, 22 tags', () => {
    expect(TN_ACCOUNTS).toHaveLength(450);
    expect(TN_TAX_GROUPS).toHaveLength(9);
    expect(TN_FISCAL_POSITIONS).toHaveLength(3);
    expect(TN_TAXES).toHaveLength(29);
    expect(TN_TAXES.filter((t) => t.amountType === 'percent')).toHaveLength(27);
    expect(TN_TAXES.filter((t) => t.amountType === 'fixed')).toHaveLength(2);
    expect(TN_TAXES.reduce((n, t) => n + t.repartitionLines.length, 0)).toBe(116);
    expect(TN_TAG_NAMES).toHaveLength(22);
    expect(TN_COUNTS).toEqual({
      accountRows: 450,
      taxGroups: 9,
      fiscalPositions: 3,
      taxes: 29,
      percentTaxes: 27,
      fixedTaxes: 2,
      repartitionLines: 116,
      tagNames: 22,
      fiscalPositionLinks: 30,
      originalTaxLinks: 15,
    });
  });

  test('the declared counts match the rows', () => {
    expect(TN_COUNTS.accountRows).toBe(TN_ACCOUNTS.length);
    expect(TN_COUNTS.taxGroups).toBe(TN_TAX_GROUPS.length);
    expect(TN_COUNTS.fiscalPositions).toBe(TN_FISCAL_POSITIONS.length);
    expect(TN_COUNTS.taxes).toBe(TN_TAXES.length);
    expect(TN_COUNTS.tagNames).toBe(TN_TAG_NAMES.length);
    expect(TN_COUNTS.fiscalPositionLinks).toBe(
      TN_TAXES.reduce((n, t) => n + t.fiscalPositionXmlids.length, 0),
    );
    expect(TN_COUNTS.originalTaxLinks).toBe(
      TN_TAXES.reduce((n, t) => n + t.originalTaxXmlids.length, 0),
    );
  });

  test('every tax has four repartition lines: base/tax x invoice/refund', () => {
    for (const tax of TN_TAXES) {
      expect(tax.repartitionLines.map((line) => [line.repartitionType, line.documentType])).toEqual(
        [
          ['base', 'invoice'],
          ['tax', 'invoice'],
          ['base', 'refund'],
          ['tax', 'refund'],
        ],
      );
    }
  });

  test('distinct repartition tag names are exactly TN_TAG_NAMES', () => {
    const distinct = new Set(
      TN_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames)),
    );
    expect([...distinct].sort()).toEqual([...TN_TAG_NAMES].sort());
  });

  test('the two 1DT stamp taxes are the only fixed taxes', () => {
    const fixed = TN_TAXES.filter((tax) => tax.amountType === 'fixed');
    expect(fixed.map((tax) => tax.xmlid)).toEqual([
      'l10n_tn_tax_vat_sale_tax_stamp',
      'l10n_tn_tax_vat_purchase_tax_stamp',
    ]);
    for (const tax of fixed) {
      expect(tax.amount).toBe('1');
      expect(tax.taxGroupXmlid).toBe('l10n_tn_tax_group_tf');
    }
  });

  test('only four 0% taxes replace domestic taxes, and every target resolves', () => {
    const taxIds = new Set(TN_TAXES.map((tax) => tax.xmlid));
    const withOriginals = TN_TAXES.filter((tax) => tax.originalTaxXmlids.length > 0);
    expect(withOriginals.map((tax) => [tax.xmlid, tax.originalTaxXmlids.length])).toEqual([
      ['l10n_tn_tax_vat_sale_0', 6],
      ['l10n_tn_tax_vat_purchase_0_fixed_assets', 3],
      ['l10n_tn_tax_vat_purchase_0_local_equipment', 3],
      ['l10n_tn_tax_vat_purchase_0_other_local', 3],
    ]);
    for (const tax of TN_TAXES) {
      for (const original of tax.originalTaxXmlids) expect(taxIds.has(original)).toBe(true);
    }
    expect(
      TN_TAXES.find((tax) => tax.xmlid === 'l10n_tn_tax_vat_sale_0')?.fiscalPositionXmlids,
    ).toEqual(['l10n_tn_fp_template_export', 'fiscal_position_template_exo']);
  });

  test('fiscal position links resolve; the domestic position is the TN one', () => {
    const positions = new Set(TN_FISCAL_POSITIONS.map((position) => position.xmlid));
    for (const tax of TN_TAXES) {
      expect(tax.fiscalPositionXmlids.length).toBeGreaterThan(0);
      for (const position of tax.fiscalPositionXmlids) expect(positions.has(position)).toBe(true);
    }
    const domestic = TN_FISCAL_POSITIONS.find(
      (position) => position.xmlid === 'l10n_tn_fp_template_domestic',
    );
    expect(domestic).toEqual({
      xmlid: 'l10n_tn_fp_template_domestic',
      sequence: 10,
      name: { en_US: 'Domestic market', fr_FR: 'Régime National' },
      autoApply: true,
      vatRequired: false,
      countryCode: 'TN',
      countryGroupXmlid: null,
    });
    expect(TN_FISCAL_POSITIONS.filter((position) => position.countryCode === 'TN')).toHaveLength(1);
  });

  test('tax groups: all TN, and VAT 9% is the one no tax uses', () => {
    expect(TN_TAX_GROUPS.every((group) => group.countryCode === 'TN')).toBe(true);
    const used = new Set(TN_TAXES.map((tax) => tax.taxGroupXmlid));
    expect(
      TN_TAX_GROUPS.filter((group) => !used.has(group.xmlid)).map((group) => group.xmlid),
    ).toEqual(['l10n_tn_tax_group_vat_9']);
    expect(TN_TAX_GROUPS.find((group) => group.xmlid === 'l10n_tn_tax_group_vat_19')?.name).toEqual(
      { en_US: 'VAT 19%', fr_FR: 'TVA 19%' },
    );
  });

  test('account rows keep Odoo ids and codes, including the two mismatches', () => {
    expect(new Set(TN_ACCOUNTS.map((account) => account.xmlid)).size).toBe(450);
    expect(new Set(TN_ACCOUNTS.map((account) => account.code)).size).toBe(450);
    expect(
      TN_ACCOUNTS.filter((account) => account.xmlid.replace('l10n_tn_', '') !== account.code).map(
        (account) => [account.xmlid, account.code],
      ),
    ).toEqual([
      ['l10n_tn_165', '1650'],
      ['l10n_tn_1670', '167'],
    ]);
    expect(TN_ACCOUNTS.filter((account) => account.reconcile)).toHaveLength(25);
    expect(new Set(TN_ACCOUNTS.map((account) => account.accountType)).size).toBe(12);
    expect(TN_ACCOUNTS.filter((account) => account.accountType === 'expense')).toHaveLength(126);
  });

  test('French translations come from the @fr columns and stay optional', () => {
    expect(TN_ACCOUNTS.find((account) => account.xmlid === 'l10n_tn_1011')?.name).toEqual({
      en_US: 'Subscribed capital - uncalled',
      fr_FR: 'Capital souscrit - non appelé',
    });
    const sale19 = TN_TAXES.find((tax) => tax.xmlid === 'l10n_tn_tax_vat_sale_19');
    expect(sale19?.name).toEqual({ en_US: '19%' });
    expect(
      TN_FISCAL_POSITIONS.find((position) => position.xmlid === 'l10n_tn_fp_template_export')?.name,
    ).toEqual({ en_US: 'Export' });
  });
});

describe('tnTaxAccountClosure', () => {
  test('is exactly the four accounts repartition lines name, in bundle order', () => {
    expect(tnTaxAccountClosure().map((account) => account.xmlid)).toEqual([
      'l10n_tn_43651',
      'l10n_tn_43666',
      'l10n_tn_437',
      'l10n_tn_6654',
    ]);
  });

  test('an unresolvable repartition account fails closed', () => {
    const [first, ...rest] = TN_TAXES;
    const broken = [
      {
        ...first!,
        repartitionLines: [
          { ...first!.repartitionLines[0]!, accountXmlid: 'l10n_tn_missing' },
          ...first!.repartitionLines.slice(1),
        ],
      },
      ...rest,
    ];
    expect(() => tnTaxAccountClosure(TN_ACCOUNTS, broken)).toThrow(TnDataError);
    try {
      tnTaxAccountClosure(TN_ACCOUNTS, broken);
    } catch (error) {
      expect((error as TnDataError).code).toBe('unknown_tax_account');
    }
  });
});
