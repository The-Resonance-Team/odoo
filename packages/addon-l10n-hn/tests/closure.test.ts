import { describe, expect, test } from 'bun:test';

import {
  HN_ACCOUNTS,
  hnTaxAccountClosure,
  hnTemplateAccountClosure,
  type HnAccountBundleRow,
} from '@odoo/addon-l10n-hn';

const account = (xmlid: string, parentXmlid: string | null = null): HnAccountBundleRow => ({
  xmlid,
  name: { en_US: xmlid },
  code: `9.9.${xmlid}`,
  accountType: 'asset_current',
  reconcile: false,
  parentXmlid,
});

describe('hnTaxAccountClosure', () => {
  test('collects exactly the repartition accounts, in discovery order', () => {
    expect(hnTaxAccountClosure().map((row) => row.xmlid)).toEqual(['cta110301', 'cta210201']);
  });

  test('walks parents first and skips seeds missing from the bundle', () => {
    const rows = [account('child', 'parent'), account('parent')];
    const taxes = [
      {
        xmlid: 'tax',
        name: {},
        description: null,
        invoiceLabel: null,
        amount: '10.0',
        amountType: 'percent',
        typeTaxUse: 'sale',
        taxGroupXmlid: null,
        priceIncludeOverride: null,
        includeBaseAmount: false,
        fiscalPositionXmlids: [],
        originalTaxXmlids: [],
        repartitionLines: [
          {
            repartitionType: 'tax',
            documentType: 'invoice',
            factorPercent: '100',
            useInTaxClosing: null,
            tagNames: [],
            accountXmlid: 'child',
          },
          {
            repartitionType: 'base',
            documentType: 'invoice',
            factorPercent: '100',
            useInTaxClosing: null,
            tagNames: [],
            accountXmlid: null,
          },
          {
            repartitionType: 'tax',
            documentType: 'invoice',
            factorPercent: '100',
            useInTaxClosing: null,
            tagNames: [],
            accountXmlid: 'missing',
          },
        ],
      },
    ];
    expect(hnTaxAccountClosure(rows, taxes).map((row) => row.xmlid)).toEqual(['parent', 'child']);
  });
});

describe('hnTemplateAccountClosure', () => {
  test('unions company defaults, account overrides and tax accounts', () => {
    const xmlids = hnTemplateAccountClosure().map((row) => row.xmlid);
    expect(xmlids).toEqual([
      'cta110205',
      'cta410103',
      'cta710101',
      'cta620202',
      'cta420102',
      'cta410101',
      'cta510101',
      'cta110201',
      'cta210101',
      'cta130601',
      'cta620201',
      'cta110301',
      'cta210201',
    ]);
    expect(new Set(xmlids).size).toBe(xmlids.length);
  });

  test('leaves accounts no default or tax references out', () => {
    const xmlids = new Set(hnTemplateAccountClosure().map((row) => row.xmlid));
    expect(xmlids.has('cta310101')).toBe(false);
    expect(xmlids.has('cta610101')).toBe(false);
    expect(HN_ACCOUNTS.length).toBeGreaterThan(xmlids.size);
  });
});
