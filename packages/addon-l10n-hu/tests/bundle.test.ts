import { describe, expect, test } from 'bun:test';

import {
  HU_ACCOUNTS,
  HU_COUNTS,
  HU_FISCAL_POSITIONS,
  HU_TAG_NAMES,
  HU_TAXES,
  HU_TAX_GROUPS,
} from '@odoo/addon-l10n-hu';

describe('HU bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 390 account rows, 5 groups, 5 positions, 48 taxes, 220 lines, 38 tags', () => {
    expect(HU_ACCOUNTS).toHaveLength(390);
    expect(HU_TAX_GROUPS).toHaveLength(5);
    expect(HU_FISCAL_POSITIONS).toHaveLength(5);
    expect(HU_TAXES).toHaveLength(48);
    expect(HU_TAXES.every((tax) => tax.amountType === 'percent')).toBe(true);
    expect(HU_TAXES.reduce((n, tax) => n + tax.repartitionLines.length, 0)).toBe(220);
    expect(HU_TAG_NAMES).toHaveLength(38);
    expect(HU_TAXES.reduce((n, tax) => n + tax.originalTaxXmlids.length, 0)).toBe(34);
    expect(HU_TAXES.reduce((n, tax) => n + tax.fiscalPositionXmlids.length, 0)).toBe(59);
    expect(HU_COUNTS.accountRows).toBe(390);
    expect(HU_COUNTS.repartitionLines).toBe(220);
  });

  test('account rows keep Odoo codes, types and translations', () => {
    const byXmlid = new Map(HU_ACCOUNTS.map((account) => [account.xmlid, account]));
    expect(byXmlid.get('l10n_hu_311')).toMatchObject({
      code: '311',
      accountType: 'asset_receivable',
      reconcile: true,
    });
    expect(byXmlid.get('l10n_hu_311')?.name.hu_HU).toBe('Belföldi követelések (forintban)');
    expect(byXmlid.get('l10n_hu_454')).toMatchObject({
      code: '454',
      accountType: 'liability_payable',
      reconcile: true,
    });
    expect(byXmlid.get('l10n_hu_211')?.name.en_US).toBe('Raw materials');
  });

  test('tax F27 keeps sequence, amount text, tags and fiscal positions', () => {
    const f27 = HU_TAXES.find((tax) => tax.xmlid === 'F27');
    expect(f27).toBeDefined();
    expect(f27?.sequence).toBe(10);
    expect(f27?.amount).toBe('27.0');
    expect(f27?.typeTaxUse).toBe('sale');
    expect(f27?.taxGroupXmlid).toBe('tax_group_afa_27');
    expect(f27?.description?.hu_HU).toBe('27% ÁFA');
    expect(f27?.fiscalPositionXmlids).toEqual([
      'fiscal_position_hu_eu_private',
      'fiscal_position_hu_national',
    ]);
    expect(f27?.repartitionLines).toHaveLength(4);
    expect(f27?.repartitionLines[0]?.tagNames).toEqual(['base_pay_27']);
    expect(f27?.repartitionLines[1]?.accountXmlid).toBe('l10n_hu_467');
  });

  test('every tax and repartition reference resolves inside the bundle', () => {
    const taxIds = new Set(HU_TAXES.map((tax) => tax.xmlid));
    const groupIds = new Set(HU_TAX_GROUPS.map((group) => group.xmlid));
    const positionIds = new Set(HU_FISCAL_POSITIONS.map((position) => position.xmlid));
    const accountIds = new Set(HU_ACCOUNTS.map((account) => account.xmlid));
    for (const tax of HU_TAXES) {
      if (tax.taxGroupXmlid) expect(groupIds.has(tax.taxGroupXmlid)).toBe(true);
      for (const alt of tax.originalTaxXmlids) expect(taxIds.has(alt)).toBe(true);
      for (const position of tax.fiscalPositionXmlids) {
        expect(positionIds.has(position)).toBe(true);
      }
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(accountIds.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('tax groups and fiscal positions carry their Odoo country links', () => {
    expect(HU_TAX_GROUPS.map((group) => group.countryCode)).toEqual(['HU', 'HU', 'HU', 'HU', 'HU']);
    const positions = new Map(HU_FISCAL_POSITIONS.map((position) => [position.xmlid, position]));
    expect(positions.get('fiscal_position_hu_national')).toMatchObject({
      sequence: 10,
      autoApply: true,
      countryCode: 'HU',
    });
    expect(positions.get('fiscal_position_hu_eu')?.countryGroupXmlid).toBe('account.europe_vat');
    expect(positions.get('fiscal_position_hu_eu')?.vatRequired).toBe(true);
    expect(positions.get('fiscal_position_hu_exempt')).toMatchObject({
      sequence: 0,
      autoApply: false,
      countryCode: null,
    });
  });
});
