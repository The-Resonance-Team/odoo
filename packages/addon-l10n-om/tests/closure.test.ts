import { describe, expect, test } from 'bun:test';

import {
  OM_ACCOUNTS,
  OM_TAXES,
  omTaxAccountClosure,
  type OmAccountBundleRow,
} from '@odoo/addon-l10n-om';

describe('omTaxAccountClosure', () => {
  test('contains every tax-referenced account once, parents first', () => {
    const closure = omTaxAccountClosure();
    const xmlids = closure.map((row) => row.xmlid);
    expect(new Set(xmlids).size).toBe(xmlids.length);
    const position = new Map(xmlids.map((xmlid, index) => [xmlid, index]));
    for (const row of closure) {
      if (row.parentXmlid !== null) {
        expect(position.has(row.parentXmlid)).toBe(true);
        expect(position.get(row.parentXmlid)!).toBeLessThan(position.get(row.xmlid)!);
      }
    }
    const referenced = new Set(
      OM_TAXES.flatMap((tax) =>
        tax.repartitionLines.flatMap((line) => (line.accountXmlid ? [line.accountXmlid] : [])),
      ),
    );
    for (const xmlid of referenced) expect(position.has(xmlid)).toBe(true);
    expect(position.has('om_group_16')).toBe(true);
  });

  test('skips an account whose parent is not in the given bundle', () => {
    const orphan: OmAccountBundleRow = {
      xmlid: 'orphan',
      name: { en_US: 'Orphan' },
      code: '999999',
      accountType: 'expense',
      reconcile: null,
      nonTrade: null,
      active: true,
      parentXmlid: 'missing_parent',
    };
    const tax = OM_TAXES[0];
    if (!tax) throw new Error('expected a tax');
    const closure = omTaxAccountClosure(
      [orphan],
      [
        {
          ...tax,
          repartitionLines: [
            {
              repartitionType: 'base',
              documentType: 'invoice',
              factorPercent: '100',
              tagNames: [],
              accountXmlid: 'orphan',
            },
          ],
        },
      ],
    );
    expect(closure.map((row) => row.xmlid)).toEqual(['orphan']);
  });

  test('is empty when nothing is referenced', () => {
    expect(omTaxAccountClosure(OM_ACCOUNTS, [])).toEqual([]);
  });
});
