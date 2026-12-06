import { describe, expect, test } from 'bun:test';

import {
  CN_ACCOUNTS,
  CN_FISCAL_POSITIONS,
  CN_TAG_NAMES,
  CN_TAXES,
  CN_TAX_GROUPS,
  CnLoadError,
  cnTaxAccountClosure,
} from '@odoo/addon-l10n-cn';
import { computeTaxMap, mapTax } from '@odoo/pkg-tax/fiscal-position';

describe('CN bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 89 account rows, 7 groups, 4 positions, 62 taxes, 242 lines, 77 tags', () => {
    expect(CN_ACCOUNTS).toHaveLength(89);
    expect(CN_TAX_GROUPS).toHaveLength(7);
    expect(CN_FISCAL_POSITIONS).toHaveLength(4);
    expect(CN_TAXES).toHaveLength(62);
    expect(CN_TAXES.filter((t) => t.amountType === 'percent')).toHaveLength(59);
    expect(CN_TAXES.filter((t) => t.amountType === 'group')).toHaveLength(3);
    const lines = CN_TAXES.flatMap((t) => t.repartitionLines);
    expect(lines).toHaveLength(242);
    expect(CN_TAG_NAMES).toHaveLength(77);
    const distinct = new Set(lines.flatMap((l) => l.tagNames));
    expect([...distinct].sort()).toEqual([...CN_TAG_NAMES].sort());
    expect(CN_TAXES.reduce((n, t) => n + t.childrenTaxXmlids.length, 0)).toBe(6);
    expect(CN_TAXES.reduce((n, t) => n + t.originalTaxXmlids.length, 0)).toBe(48);
    expect(CN_TAXES.reduce((n, t) => n + t.fiscalPositionXmlids.length, 0)).toBe(59);
  });

  test('group taxes carry no amount, no repartition lines, and children', () => {
    for (const tax of CN_TAXES.filter((t) => t.amountType === 'group')) {
      expect(tax.amount).toBeNull();
      expect(tax.repartitionLines).toHaveLength(0);
      expect(tax.childrenTaxXmlids.length).toBeGreaterThan(0);
      expect(tax.taxGroupXmlid).toBeNull();
    }
  });

  test('the six withholding tax lines keep factor -100 and use_in_tax_closing false', () => {
    const withholding = CN_TAXES.filter((t) =>
      [
        'l10n_cn_tax_purchase_13_I_W',
        'l10n_cn_tax_purchase_9_I_W',
        'l10n_cn_tax_purchase_6_I_W',
      ].includes(t.xmlid),
    );
    expect(withholding).toHaveLength(3);
    for (const tax of withholding) {
      const negative = tax.repartitionLines.filter((l) => l.factorPercent === '-100');
      expect(negative).toHaveLength(2);
      for (const line of negative) {
        expect(line.repartitionType).toBe('tax');
        expect(line.useInTaxClosing).toBe(false);
        expect(line.accountXmlid).toBe('l10n_cn_common_account_222108');
      }
    }
    // No other line sets use_in_tax_closing explicitly.
    const explicit = CN_TAXES.flatMap((t) => t.repartitionLines).filter(
      (l) => l.useInTaxClosing !== null,
    );
    expect(explicit).toHaveLength(6);
  });

  test('no invented dates: taxes carry no effective dates', () => {
    for (const tax of CN_TAXES) {
      expect(tax).not.toHaveProperty('effectiveFrom');
      expect(tax).not.toHaveProperty('effectiveTo');
    }
  });
});

describe('cnTaxAccountClosure', () => {
  test('is exactly the 6-account tax-reference closure, parents first', () => {
    const closure = cnTaxAccountClosure();
    expect(closure.map((a) => a.xmlid)).toEqual([
      'l10n_cn_common_account_2221',
      'l10n_cn_common_account_222101',
      'l10n_cn_common_account_22210101',
      'l10n_cn_common_account_222109',
      'l10n_cn_common_account_22210102',
      'l10n_cn_common_account_222108',
    ]);
    const pos = new Map(closure.map((a, i) => [a.xmlid, i]));
    for (const row of closure) {
      if (row.parentXmlid) {
        expect(pos.get(row.parentXmlid)!).toBeLessThan(pos.get(row.xmlid)!);
      }
    }
  });

  test('every referenced repartition account is in the closure', () => {
    const inClosure = new Set(cnTaxAccountClosure().map((a) => a.xmlid));
    for (const tax of CN_TAXES) {
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(inClosure.has(line.accountXmlid)).toBe(true);
      }
    }
  });
});

describe('pkg-tax fiscal position mapping on the CN bundle', () => {
  const idByXmlid = new Map(CN_TAXES.map((t, i) => [t.xmlid, i + 1]));
  const id = (xmlid: string): number => {
    const found = idByXmlid.get(xmlid);
    if (found === undefined) throw new Error(`unknown tax ${xmlid}`);
    return found;
  };
  const specialId = 10_000;
  const otherId = 10_001;
  const specialMembers = CN_TAXES.filter((t) =>
    t.fiscalPositionXmlids.includes('l10n_cn_fp_special'),
  );
  const special = {
    id: specialId,
    taxMap: computeTaxMap(
      specialMembers.map((t) => ({
        id: id(t.xmlid),
        originalTaxIds: t.originalTaxXmlids.map(id),
      })),
    ),
  };

  test('a replaced tax maps to its special-invoice destination, deduplicated', () => {
    expect(
      mapTax(special, [
        { id: id('l10n_cn_tax_sales_13_G_O'), fiscalPositionIds: [otherId] },
        { id: id('l10n_cn_tax_sales_13_G_N'), fiscalPositionIds: [otherId] },
      ]),
    ).toEqual([id('l10n_cn_tax_sales_13_G_S')]);
  });

  test('a destination tax keeps itself when it belongs to the position', () => {
    expect(
      mapTax(special, [{ id: id('l10n_cn_tax_sales_13_G_S'), fiscalPositionIds: [specialId] }]),
    ).toEqual([id('l10n_cn_tax_sales_13_G_S')]);
  });

  test('an unmapped tax restricted to another position is dropped', () => {
    expect(
      mapTax(special, [{ id: id('l10n_cn_tax_sales_3_R_2'), fiscalPositionIds: [otherId] }]),
    ).toEqual([]);
  });

  test('an unmapped tax with no position keeps itself', () => {
    expect(mapTax(special, [{ id: id('l10n_cn_tax_sales_2_R'), fiscalPositionIds: [] }])).toEqual([
      id('l10n_cn_tax_sales_2_R'),
    ]);
  });
});

describe('CnLoadError', () => {
  test('carries a stable code', () => {
    const err = new CnLoadError('unsupported_reload_state', 'unsupported_reload_state: x');
    expect(err.code).toBe('unsupported_reload_state');
    expect(err.message).toContain('unsupported_reload_state');
  });
});
