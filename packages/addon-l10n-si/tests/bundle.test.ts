import { describe, expect, test } from 'bun:test';

import {
  SI_ACCOUNTS,
  SI_COUNTS,
  SI_FISCAL_POSITIONS,
  SI_TAXES,
  SI_TAX_GROUPS,
  SI_TAX_TAG_NAMES,
} from '../index';

describe('SI chart bundle', () => {
  test('the pinned counts match the rows', () => {
    expect(SI_COUNTS.accountRows).toBe(SI_ACCOUNTS.length);
    expect(SI_COUNTS.taxGroups).toBe(SI_TAX_GROUPS.length);
    expect(SI_COUNTS.fiscalPositions).toBe(SI_FISCAL_POSITIONS.length);
    expect(SI_COUNTS.taxes).toBe(SI_TAXES.length);
    expect(SI_COUNTS.repartitionLines).toBe(
      SI_TAXES.reduce((n, tax) => n + tax.repartitionLines.length, 0),
    );
    expect(SI_COUNTS.taxTagNames).toBe(SI_TAX_TAG_NAMES.length);
    expect(SI_COUNTS.fiscalPositionLinks).toBe(
      SI_TAXES.reduce((n, tax) => n + tax.fiscalPositionXmlids.length, 0),
    );
    expect(SI_COUNTS.originalTaxLinks).toBe(
      SI_TAXES.reduce((n, tax) => n + tax.originalTaxXmlids.length, 0),
    );
  });

  test('every account has a six-digit code and a Slovenian name', () => {
    for (const account of SI_ACCOUNTS) {
      expect(account.code).toMatch(/^\d{6}$/);
      expect(account.name.en_US).not.toBe('');
      expect(account.name.sl).toBeDefined();
    }
    expect(new Set(SI_ACCOUNTS.map((account) => account.code)).size).toBe(SI_ACCOUNTS.length);
  });

  test('every tax group is Slovenian', () => {
    for (const group of SI_TAX_GROUPS) expect(group.countryCode).toBe('SI');
  });

  test('every tax reference resolves inside the bundle', () => {
    const accounts = new Set(SI_ACCOUNTS.map((row) => row.xmlid));
    const taxes = new Set(SI_TAXES.map((row) => row.xmlid));
    const groups = new Set(SI_TAX_GROUPS.map((row) => row.xmlid));
    const positions = new Set(SI_FISCAL_POSITIONS.map((row) => row.xmlid));
    for (const tax of SI_TAXES) {
      if (tax.taxGroupXmlid) expect(groups.has(tax.taxGroupXmlid)).toBe(true);
      for (const fp of tax.fiscalPositionXmlids) expect(positions.has(fp)).toBe(true);
      for (const original of tax.originalTaxXmlids) expect(taxes.has(original)).toBe(true);
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(accounts.has(line.accountXmlid)).toBe(true);
      }
    }
    for (const position of SI_FISCAL_POSITIONS) {
      for (const pair of position.accountPairs) {
        expect(accounts.has(pair.sourceXmlid)).toBe(true);
        expect(accounts.has(pair.destinationXmlid)).toBe(true);
      }
    }
  });

  test('keeps Odoo row values', () => {
    const customer = SI_ACCOUNTS.find((row) => row.xmlid === 'gd_acc_120000');
    expect(customer?.code).toBe('120000');
    expect(customer?.accountType).toBe('asset_receivable');
    expect(customer?.reconcile).toBe(true);

    const sale22 = SI_TAXES.find((row) => row.xmlid === 'gd_taxr_3');
    expect(sale22?.amount).toBe('22.00');
    expect(sale22?.amountType).toBe('percent');
    expect(sale22?.taxGroupXmlid).toBe('tax_group_22');
    expect(sale22?.repartitionLines[0]?.tagNames).toEqual(['11', 'ir_7']);

    const eu = SI_FISCAL_POSITIONS.find((row) => row.xmlid === 'gd_fp_eu');
    expect(eu?.countryGroupXmlid).toBe('account.europe_vat');
    expect(eu?.accountPairs.length).toBeGreaterThan(0);
  });

  test('tax tag names are the sorted unique set of repartition tags', () => {
    const tags = [
      ...new Set(SI_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((l) => l.tagNames))),
    ];
    expect([...SI_TAX_TAG_NAMES]).toEqual(tags.sort());
  });
});
