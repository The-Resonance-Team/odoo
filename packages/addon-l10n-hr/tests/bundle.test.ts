import { describe, expect, test } from 'bun:test';

import {
  HR_ACCOUNTS,
  HR_COUNTS,
  HR_FISCAL_POSITIONS,
  HR_PROVENANCE,
  HR_TAG_NAMES,
  HR_TAXES,
  HR_TAX_GROUPS,
} from '@odoo/addon-l10n-hr';

const byTax = (xmlid: string) => {
  const tax = HR_TAXES.find((row) => row.xmlid === xmlid);
  if (!tax) throw new Error(`missing tax ${xmlid}`);
  return tax;
};

describe('HR bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 554 accounts, 4 groups, 5 positions, 29 taxes, 142 lines, 66 tags', () => {
    expect(HR_ACCOUNTS).toHaveLength(554);
    expect(HR_TAX_GROUPS).toHaveLength(4);
    expect(HR_FISCAL_POSITIONS).toHaveLength(5);
    expect(HR_TAXES).toHaveLength(29);
    expect(HR_TAXES.filter((tax) => tax.amountType === 'percent')).toHaveLength(29);
    expect(HR_TAXES.filter((tax) => tax.amountType === 'group')).toHaveLength(0);
    expect(HR_TAXES.flatMap((tax) => tax.repartitionLines)).toHaveLength(142);
    expect(HR_TAG_NAMES).toHaveLength(66);
    expect(HR_COUNTS.alternativeLinks).toBe(18);
    expect(HR_COUNTS.fiscalPositionLinks).toBe(37);
    expect(HR_COUNTS.accountLinks).toBe(64);
    expect(HR_PROVENANCE.odooCommit).toBe('67611077d3ee');
  });

  test('every repartition tag name is listed once, in first-seen order', () => {
    const distinct = new Set(
      HR_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames)),
    );
    expect([...distinct]).toEqual([...HR_TAG_NAMES]);
    expect(new Set(HR_TAG_NAMES).size).toBe(HR_TAG_NAMES.length);
  });

  test('tax groups are the four PDV rates, all on Croatia', () => {
    expect(HR_TAX_GROUPS.map((group) => group.name.en_US)).toEqual([
      'PDV 0%',
      'PDV 5%',
      'PDV 13%',
      'PDV 25%',
    ]);
    for (const group of HR_TAX_GROUPS) expect(group.countryCode).toBe('HR');
  });

  test('fiscal positions keep sequence, auto-apply and country-group values', () => {
    const byXmlid = new Map(HR_FISCAL_POSITIONS.map((row) => [row.xmlid, row]));
    const national = byXmlid.get('fiscal_position_hr_national');
    expect(national?.sequence).toBe(10);
    expect(national?.autoApply).toBe(true);
    expect(national?.vatRequired).toBe(true);
    expect(national?.countryCode).toBe('HR');
    const eu = byXmlid.get('fiscal_position_hr_eu');
    expect(eu?.sequence).toBe(20);
    expect(eu?.countryGroupXmlid).toBe('account.europe_vat');
    const exempt = byXmlid.get('fiscal_position_hr_exempt');
    expect(exempt?.sequence).toBe(0);
    expect(exempt?.autoApply).toBe(false);
    expect(exempt?.countryCode).toBeNull();
  });

  test('a domestic 25% sale tax keeps its four repartition lines', () => {
    const tax = byTax('VAT_S_IN_ROC_25');
    expect(tax.amount).toBe('25.0');
    expect(tax.typeTaxUse).toBe('sale');
    expect(tax.taxGroupXmlid).toBe('tax_group_pdv_25');
    expect(tax.fiscalPositionXmlids).toEqual([
      'fiscal_position_hr_national',
      'fiscal_position_hr_person_private',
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
      tagNames: ['II.3_base'],
      accountXmlid: null,
    });
    expect(tax.repartitionLines[1]?.accountXmlid).toBe('hr_240000');
  });

  test('source quirks are preserved: a 5% purchase on the 13% group, a "P" sale tax', () => {
    expect(byTax('VAT_P_NOT_IN_EU_5').taxGroupXmlid).toBe('tax_group_pdv_13');
    expect(byTax('VAT_P_install_assemb_goods_O').typeTaxUse).toBe('sale');
    expect(HR_TAXES.find((tax) => tax.xmlid === 'VAT_P_IN_ROC_5')?.taxGroupXmlid).toBe(
      'tax_group_pdv_5',
    );
  });

  test('keeps alternative taxes and legal notes verbatim', () => {
    const tax = byTax('VAT_S_EU_G');
    expect(tax.originalTaxXmlids).toEqual(['VAT_S_IN_ROC_25', 'VAT_S_IN_ROC_5', 'VAT_S_IN_ROC_13']);
    expect(tax.invoiceLegalNotes).toContain('Article 138 of the Directive 2006/112/EC');
    expect(byTax('VAT_S_EU_S').invoiceLegalNotes).toContain('Article 196');
  });

  test('the negative tax lines keep factor -100', () => {
    const negative = HR_TAXES.flatMap((tax) => tax.repartitionLines).filter(
      (line) => line.factorPercent === '-100',
    );
    expect(negative).toHaveLength(26);
    expect(negative.every((line) => line.repartitionType === 'tax')).toBe(true);
  });
});

describe('HR chart of accounts', () => {
  test('554 unique six-digit RRIF codes', () => {
    expect(new Set(HR_ACCOUNTS.map((account) => account.code)).size).toBe(554);
    expect(HR_ACCOUNTS.every((account) => /^\d{6}$/.test(account.code))).toBe(true);
    expect(HR_ACCOUNTS[0]?.xmlid).toBe('hr_000000');
    expect(HR_ACCOUNTS[0]?.code).toBe('000000');
  });

  test('translated names and account types are kept', () => {
    const receivable = HR_ACCOUNTS.find((account) => account.xmlid === 'hr_120000');
    expect(receivable?.accountType).toBe('asset_receivable');
    expect(receivable?.name.en_US).toBe('Trade receivables');
    expect(receivable?.name.hr_HR).toContain('Potraživanja od kupaca');
    expect(HR_ACCOUNTS.filter((account) => account.nonTrade === true)).toHaveLength(2);
    expect(HR_ACCOUNTS.filter((account) => account.reconcile === true)).toHaveLength(57);
  });
});
