import { describe, expect, test } from 'bun:test';

import {
  KUNA_ACCOUNTS,
  KUNA_COUNTS,
  KUNA_FISCAL_POSITIONS,
  KUNA_PROVENANCE,
  KUNA_TAG_NAMES,
  KUNA_TAXES,
  KUNA_TAX_GROUPS,
} from '@odoo/addon-l10n-hr-kuna';

const byTax = (xmlid: string) => {
  const tax = KUNA_TAXES.find((row) => row.xmlid === xmlid);
  if (!tax) throw new Error(`missing tax ${xmlid}`);
  return tax;
};

describe('Kuna bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 1674 accounts, 5 groups, 4 positions, 33 taxes, 140 lines, 30 tags', () => {
    expect(KUNA_ACCOUNTS).toHaveLength(1674);
    expect(KUNA_TAX_GROUPS).toHaveLength(5);
    expect(KUNA_FISCAL_POSITIONS).toHaveLength(4);
    expect(KUNA_TAXES).toHaveLength(33);
    expect(KUNA_TAXES.filter((tax) => tax.amountType === 'percent')).toHaveLength(33);
    expect(KUNA_TAXES.filter((tax) => tax.amountType === 'group')).toHaveLength(0);
    expect(KUNA_TAXES.flatMap((tax) => tax.repartitionLines)).toHaveLength(140);
    expect(KUNA_TAG_NAMES).toHaveLength(30);
    expect(KUNA_COUNTS.fiscalPositionAccountLinks).toBe(3);
    expect(KUNA_COUNTS.alternativeLinks).toBe(5);
    expect(KUNA_COUNTS.fiscalPositionLinks).toBe(33);
    expect(KUNA_COUNTS.accountLinks).toBe(52);
    expect(KUNA_PROVENANCE.odooCommit).toBe('67611077d3ee');
    expect(KUNA_PROVENANCE.template).toBe('hr_kuna');
  });

  test('every repartition tag name is listed once, in first-seen order', () => {
    const distinct = new Set(
      KUNA_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames)),
    );
    expect([...distinct]).toEqual([...KUNA_TAG_NAMES]);
    expect(new Set(KUNA_TAG_NAMES).size).toBe(KUNA_TAG_NAMES.length);
  });

  test('tax groups are the five PDV rates, all on Croatia', () => {
    expect(KUNA_TAX_GROUPS.map((group) => group.name.en_US)).toEqual([
      'PDV 0%',
      'PDV 10%',
      'PDV 25%',
      'PDV 30%',
      'PDV 70%',
    ]);
    for (const group of KUNA_TAX_GROUPS) expect(group.countryCode).toBe('HR');
  });

  test('fiscal positions keep names, country and account mappings', () => {
    const byXmlid = new Map(KUNA_FISCAL_POSITIONS.map((row) => [row.xmlid, row]));
    const national = byXmlid.get('account_fiscal_position_template_rrif_domairpartneri0');
    expect(national?.name.en_US).toBe('R1 partneri');
    expect(national?.countryCode).toBe('HR');
    expect(national?.accountMappings).toEqual([]);
    const eu = byXmlid.get('account_fiscal_position_template_rrif_3');
    expect(eu?.name.en_US).toBe('EU Inozemni');
    expect(eu?.countryCode).toBeNull();
    expect(eu?.accountMappings).toEqual([
      { sourceXmlid: 'kp_rrif1200', destinationXmlid: 'kp_rrif1210' },
      { sourceXmlid: 'kp_rrif2200', destinationXmlid: 'kp_rrif2210' },
    ]);
    const foreign = byXmlid.get('account_fiscal_position_template_rrif_4');
    expect(foreign?.name.en_US).toBe('Inozemni');
  });

  test('a domestic 25% sale tax keeps its four repartition lines', () => {
    const tax = byTax('rrif_pdv_25');
    expect(tax.amount).toBe('25.0');
    expect(tax.typeTaxUse).toBe('sale');
    expect(tax.taxGroupXmlid).toBe('tax_group_25');
    expect(tax.fiscalPositionXmlids).toEqual([
      'account_fiscal_position_template_rrif_domairpartneri0',
    ]);
    expect(tax.repartitionLines.map((line) => line.repartitionType)).toEqual([
      'base',
      'tax',
      'base',
      'tax',
    ]);
    expect(tax.repartitionLines[0]).toEqual({
      repartitionType: 'base',
      documentType: 'invoice',
      factorPercent: '100',
      tagNames: ['II.3 Izdani računi po stopi 25% (osnovica)'],
      accountXmlid: null,
    });
    expect(tax.repartitionLines[1]?.accountXmlid).toBe('kp_rrif24003');
  });

  test('a mixed-deduction tax keeps its 30/70 split lines', () => {
    const tax = byTax('rrif_ppdnp1_3070_1');
    expect(tax.repartitionLines.map((line) => [line.repartitionType, line.factorPercent])).toEqual([
      ['base', '100'],
      ['tax', '30'],
      ['tax', '70'],
      ['base', '100'],
      ['tax', '30'],
      ['tax', '70'],
    ]);
    expect(tax.repartitionLines[1]?.accountXmlid).toBe('kp_rrif4199');
    expect(tax.repartitionLines[2]?.accountXmlid).toBe('kp_rrif14002');
    expect(tax.repartitionLines[1]?.tagNames).toEqual(['Nepriznati pretporez 25% (p)']);
  });

  test('keeps alternative taxes verbatim', () => {
    expect(byTax('rrif_pdv_osl_izvoz_0').originalTaxXmlids).toEqual([
      'rrif_pdv_25',
      'rrif_pdv_25usl',
    ]);
    expect(byTax('rrif_ppr2_25').originalTaxXmlids).toEqual(['rrif_pp_25usl']);
  });

  test('all taxes are percent taxes typed sale or purchase', () => {
    expect([...new Set(KUNA_TAXES.map((tax) => tax.typeTaxUse))].sort()).toEqual([
      'purchase',
      'sale',
    ]);
    expect(KUNA_TAXES.every((tax) => tax.amountType === 'percent')).toBe(true);
    expect(
      KUNA_TAXES.flatMap((tax) => tax.repartitionLines).filter(
        (line) => line.factorPercent === '-100',
      ),
    ).toHaveLength(0);
  });
});

describe('Kuna chart of accounts', () => {
  test('1674 unique RRIF codes of 4 or 5 digits', () => {
    expect(new Set(KUNA_ACCOUNTS.map((account) => account.code)).size).toBe(1674);
    expect([...new Set(KUNA_ACCOUNTS.map((account) => account.code.length))].sort()).toEqual([
      4, 5,
    ]);
  });

  test('nine account types and 81 reconcilable accounts', () => {
    expect([...new Set(KUNA_ACCOUNTS.map((account) => account.accountType))].sort()).toEqual([
      'asset_current',
      'asset_non_current',
      'asset_receivable',
      'expense',
      'income',
      'liability_current',
      'liability_non_current',
      'liability_payable',
      'off_balance',
    ]);
    expect(KUNA_ACCOUNTS.filter((account) => account.reconcile === true)).toHaveLength(81);
    expect(KUNA_ACCOUNTS.filter((account) => account.nonTrade === true)).toHaveLength(0);
  });
});
