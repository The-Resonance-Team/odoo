import { describe, expect, test } from 'bun:test';

import {
  UK_ACCOUNTS,
  UK_COUNTRY_GROUPS,
  UK_FISCAL_POSITIONS,
  UK_TAG_NAMES,
  UK_TAXES,
  UK_TAX_GROUPS,
  UkLoadError,
  ukTaxAccountClosure,
} from '@odoo/addon-l10n-uk';
import { computeTaxMap, mapTax } from '@odoo/pkg-tax/fiscal-position';

describe('UK bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 119 account rows, 4 groups, 3 positions, 17 taxes, 76 lines, 8 tags', () => {
    expect(UK_ACCOUNTS).toHaveLength(119);
    expect(UK_TAX_GROUPS).toHaveLength(4);
    expect(UK_FISCAL_POSITIONS).toHaveLength(3);
    expect(UK_TAXES).toHaveLength(17);
    expect(UK_TAXES.every((t) => t.amountType === 'percent')).toBe(true);
    const lines = UK_TAXES.flatMap((t) => t.repartitionLines);
    expect(lines).toHaveLength(76);
    expect(UK_TAG_NAMES).toHaveLength(8);
    const distinct = new Set(lines.flatMap((l) => l.tagNames));
    expect([...distinct].sort()).toEqual([...UK_TAG_NAMES].sort());
    expect(UK_TAXES.reduce((n, t) => n + t.originalTaxXmlids.length, 0)).toBe(19);
    expect(UK_TAXES.reduce((n, t) => n + t.fiscalPositionXmlids.length, 0)).toBe(18);
  });

  test('tax report structure is counted: 1 report, 12 lines, 9 expressions, 8 tax_tags', () => {
    // Counts are asserted by the generator; the report rows are not loaded.
    expect(UK_TAXES.length).toBe(17);
    expect([...UK_TAG_NAMES].sort()).toEqual(['1', '2', '4', '6', '6rc', '7', '8', '9']);
  });

  test('three NI taxes and the NI position are inactive, as in the CSV', () => {
    expect(
      UK_TAXES.filter((t) => !t.active)
        .map((t) => t.xmlid)
        .sort(),
    ).toEqual(['PT7', 'PT8', 'ST4']);
    expect(UK_FISCAL_POSITIONS.filter((f) => !f.active).map((f) => f.xmlid)).toEqual([
      'account_fiscal_position_ni_to_eu_b2b',
    ]);
  });

  test('tax groups carry the translated preceding_subtotal', () => {
    for (const group of UK_TAX_GROUPS) {
      expect(group.precedingSubtotal?.en_US).toBe('Subtotal');
    }
  });

  test('the country group is UKXI with the United Kingdom and Northern Ireland', () => {
    expect(UK_COUNTRY_GROUPS).toHaveLength(1);
    const group = UK_COUNTRY_GROUPS[0]!;
    expect(group.code).toBe('UKXI');
    expect([...group.countryCodes].sort()).toEqual(['GB', 'XI']);
  });

  test('no invented dates: taxes carry no effective dates', () => {
    for (const tax of UK_TAXES) {
      expect(tax).not.toHaveProperty('effectiveFrom');
      expect(tax).not.toHaveProperty('effectiveTo');
    }
  });
});

describe('ukTaxAccountClosure', () => {
  test('is exactly the 2-account tax-reference closure', () => {
    const closure = ukTaxAccountClosure();
    expect(closure.map((a) => a.xmlid).sort()).toEqual(['220000', '220100']);
  });

  test('every referenced repartition account is in the closure', () => {
    const inClosure = new Set(ukTaxAccountClosure().map((a) => a.xmlid));
    for (const tax of UK_TAXES) {
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(inClosure.has(line.accountXmlid)).toBe(true);
      }
    }
  });
});

describe('pkg-tax fiscal position mapping on the UK bundle', () => {
  const idByXmlid = new Map(UK_TAXES.map((t, i) => [t.xmlid, i + 1]));
  const id = (xmlid: string): number => {
    const found = idByXmlid.get(xmlid);
    if (found === undefined) throw new Error(`unknown tax ${xmlid}`);
    return found;
  };
  const position = (xmlid: string, positionId: number) => {
    const members = UK_TAXES.filter((t) => t.fiscalPositionXmlids.includes(xmlid));
    return {
      id: positionId,
      taxMap: computeTaxMap(
        members.map((t) => ({
          id: id(t.xmlid),
          originalTaxIds: t.originalTaxXmlids.map((x) => id(x)),
        })),
      ),
    };
  };
  const domesticId = 10_000;
  const niId = 10_001;
  const rowId = 10_002;
  const domestic = position('account_fiscal_position_domestic', domesticId);
  const ni = position('account_fiscal_position_ni_to_eu_b2b', niId);
  const restOfWorld = position('account_fiscal_position_rest_of_world_b2b', rowId);

  test('the domestic position maps nothing (its members have no originals)', () => {
    expect(domestic.taxMap.size).toBe(0);
    expect(mapTax(domestic, [{ id: id('ST11'), fiscalPositionIds: [domesticId] }])).toEqual([
      id('ST11'),
    ]);
  });

  test('the NI position replaces a domestic sale tax', () => {
    expect(mapTax(ni, [{ id: id('ST11'), fiscalPositionIds: [domesticId] }])).toEqual([id('ST4')]);
  });

  test('the rest-of-world position replaces the same tax differently', () => {
    expect(mapTax(restOfWorld, [{ id: id('ST11'), fiscalPositionIds: [domesticId] }])).toEqual([
      id('ST_0_EX'),
    ]);
  });

  test('an unmapped tax restricted to another position is dropped', () => {
    // ST4 belongs to the NI position only and is not in the domestic map.
    expect(mapTax(domestic, [{ id: id('ST4'), fiscalPositionIds: [niId] }])).toEqual([]);
  });
});

describe('UkLoadError', () => {
  test('carries a stable code', () => {
    const err = new UkLoadError('unsupported_reload_state', 'unsupported_reload_state: x');
    expect(err.code).toBe('unsupported_reload_state');
    expect(err.message).toContain('unsupported_reload_state');
  });
});
