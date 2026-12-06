import { describe, expect, test } from 'bun:test';

import {
  US_ACCOUNTS,
  US_FISCAL_POSITIONS,
  US_TAXES,
  US_TAX_GROUPS,
  UsLoadError,
  usTaxAccountClosure,
} from '@odoo/addon-l10n-us';
import { computeTaxMap, mapTax } from '@odoo/pkg-tax/fiscal-position';

describe('US bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 129 account rows, 23 groups, 2 positions, 46 taxes, 184 lines, no tags', () => {
    expect(US_ACCOUNTS).toHaveLength(129);
    expect(US_TAX_GROUPS).toHaveLength(23);
    expect(US_FISCAL_POSITIONS).toHaveLength(2);
    expect(US_TAXES).toHaveLength(46);
    expect(US_TAXES.every((t) => t.amountType === 'percent')).toBe(true);
    expect(US_TAXES.reduce((n, t) => n + t.repartitionLines.length, 0)).toBe(184);
    expect(US_TAXES.reduce((n, t) => n + t.fiscalPositionXmlids.length, 0)).toBe(46);
    expect(US_TAXES.every((t) => t.repartitionLines.every((l) => l.tagNames.length === 0))).toBe(
      true,
    );
    expect(US_TAXES.every((t) => t.fiscalPositionXmlids.length === 1)).toBe(true);
  });

  test('exact decimal amounts are carried as text', () => {
    const values = new Set(US_TAXES.map((t) => t.amount));
    expect(values.has('4.225')).toBe(true);
    expect(values.has('6.875')).toBe(true);
    expect(values.has('0')).toBe(true);
  });

  test('the six l10n_us_account columns are absent from the bundle', () => {
    // The chart template populates none of them; the generator asserts
    // that the CSV has no such column and template_us.py sets none.
    for (const tax of US_TAXES) {
      expect(tax).not.toHaveProperty('l10nUsJurisdictionType');
      expect(tax).not.toHaveProperty('l10nUsStateId');
      expect(tax).not.toHaveProperty('l10nUsCountyId');
      expect(tax).not.toHaveProperty('l10nUsCityId');
      expect(tax).not.toHaveProperty('l10nUsExemptParentTaxId');
      expect(tax).not.toHaveProperty('l10nUsNontaxableParentTaxId');
    }
  });

  test('no invented dates: taxes carry no effective dates', () => {
    for (const tax of US_TAXES) {
      expect(tax).not.toHaveProperty('effectiveFrom');
      expect(tax).not.toHaveProperty('effectiveTo');
    }
  });
});

describe('usTaxAccountClosure', () => {
  test('is exactly the 2-account tax-reference closure with no codes', () => {
    const closure = usTaxAccountClosure();
    expect(closure.map((a) => a.xmlid).sort()).toEqual([
      'account_account_us_tax_paid',
      'account_account_us_tax_received',
    ]);
    expect(closure.every((a) => a.code === null)).toBe(true);
  });

  test('every referenced repartition account is in the closure', () => {
    const inClosure = new Set(usTaxAccountClosure().map((a) => a.xmlid));
    for (const tax of US_TAXES) {
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(inClosure.has(line.accountXmlid)).toBe(true);
      }
    }
  });
});

describe('pkg-tax fiscal position mapping on the US bundle', () => {
  const idByXmlid = new Map(US_TAXES.map((t, i) => [t.xmlid, i + 1]));
  const id = (xmlid: string): number => {
    const found = idByXmlid.get(xmlid);
    if (found === undefined) throw new Error(`unknown tax ${xmlid}`);
    return found;
  };
  const position = (xmlid: string, positionId: number) => {
    const members = US_TAXES.filter((t) => t.fiscalPositionXmlids.includes(xmlid));
    return {
      id: positionId,
      taxMap: computeTaxMap(
        // The US data has no original_tax_ids column at all.
        members.map((t) => ({ id: id(t.xmlid), originalTaxIds: [] })),
      ),
    };
  };
  const domesticId = 10_000;
  const exportId = 10_001;
  const domestic = position('account_fiscal_position_us_domestic', domesticId);
  const foreign = position('account_fiscal_position_us_export', exportId);
  const firstDomestic = US_TAXES.find((t) =>
    t.fiscalPositionXmlids.includes('account_fiscal_position_us_domestic'),
  )!;
  // Every US tax links to the Domestic position; Foreign Trade has none.

  test('the US positions map nothing (no originals in the data)', () => {
    expect(domestic.taxMap.size).toBe(0);
    expect(foreign.taxMap.size).toBe(0);
    expect(
      mapTax(domestic, [{ id: id(firstDomestic.xmlid), fiscalPositionIds: [domesticId] }]),
    ).toEqual([id(firstDomestic.xmlid)]);
  });

  test('a tax restricted to another position is dropped', () => {
    expect(
      mapTax(domestic, [{ id: id(firstDomestic.xmlid), fiscalPositionIds: [exportId] }]),
    ).toEqual([]);
  });
});

describe('UsLoadError', () => {
  test('carries a stable code', () => {
    const err = new UsLoadError('unsupported_reload_state', 'unsupported_reload_state: x');
    expect(err.code).toBe('unsupported_reload_state');
    expect(err.message).toContain('unsupported_reload_state');
  });
});
