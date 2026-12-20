import { describe, expect, test } from 'bun:test';

import {
  boTaxAccountClosure,
  boTemplateAccountClosure,
  type BoAccountBundleRow,
  type BoTaxBundleRow,
} from '@odoo/addon-l10n-bo';

const account = (xmlid: string, parentXmlid: string | null = null): BoAccountBundleRow => ({
  xmlid,
  name: { en_US: xmlid },
  code: xmlid,
  accountType: 'asset_current',
  tagXmlids: [],
  reconcile: null,
  nonTrade: null,
  parentXmlid,
});

const tax = (accountXmlid: string | null): BoTaxBundleRow => ({
  xmlid: 'tax',
  name: { en_US: 'tax' },
  description: null,
  invoiceLabel: null,
  amount: '13.0',
  amountType: 'percent',
  typeTaxUse: 'sale',
  taxGroupXmlid: null,
  isBaseAffected: null,
  childrenTaxXmlids: [],
  includeBaseAmount: false,
  priceIncludeOverride: null,
  fiscalPositionXmlids: [],
  originalTaxXmlids: [],
  repartitionLines: [
    {
      repartitionType: 'tax',
      documentType: 'invoice',
      factorPercent: '100',
      useInTaxClosing: null,
      tagNames: [],
      accountXmlid,
    },
  ],
});

describe('BO account closures', () => {
  test('tax closure is the seven repartition accounts of the BO taxes', () => {
    const closure = boTaxAccountClosure();
    expect(closure.map((row) => row.xmlid).sort()).toEqual([
      'l10n_bo_2135',
      'l10n_bo_2136',
      'l10n_bo_2137',
      'l10n_bo_2138',
      'l10n_bo_52091',
      'l10n_bo_52092',
      'l10n_bo_52093',
    ]);
    expect(new Set(closure.map((row) => row.xmlid)).size).toBe(closure.length);
  });

  test('template closure adds the company and account-override references', () => {
    const closure = boTemplateAccountClosure();
    expect(closure).toHaveLength(20);
    expect(closure[0]?.xmlid).toBe('l10n_bo_11211');
    const xmlids = new Set(closure.map((row) => row.xmlid));
    for (const xmlid of [
      'l10n_bo_11211',
      'l10n_bo_4303',
      'l10n_bo_5602',
      'l10n_bo_5104',
      'l10n_bo_4102',
      'l10n_bo_4301',
      'l10n_bo_5601',
      'l10n_bo_4101',
      'l10n_bo_53008',
      'l10n_bo_1121',
      'l10n_bo_2121',
      'l10n_bo_1133',
      'l10n_bo_5106',
      'l10n_bo_2135',
      'l10n_bo_52093',
    ]) {
      expect(xmlids.has(xmlid)).toBe(true);
    }
  });

  test('parents come first in a synthetic parent chain', () => {
    const accounts = [account('a', 'b'), account('b', 'c'), account('c')];
    expect(boTaxAccountClosure(accounts, [tax('a')]).map((row) => row.xmlid)).toEqual([
      'c',
      'b',
      'a',
    ]);
    expect(boTaxAccountClosure(accounts, [tax(null)])).toEqual([]);
  });
});
