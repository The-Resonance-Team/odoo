import { describe, expect, test } from 'bun:test';

import {
  UA_ACCOUNTS,
  UA_ACCOUNT_TAGS,
  UA_COUNTS,
  UA_PROVENANCE,
  UA_TAXES,
  UA_TAX_GROUPS,
} from '@odoo/addon-l10n-ua';

describe('UA bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 383 rows (51 groups, 332 active), 7 groups, 13 taxes, 48 lines, 1 tag', () => {
    expect(UA_ACCOUNTS).toHaveLength(383);
    expect(UA_ACCOUNTS.filter((row) => row.active === false)).toHaveLength(51);
    expect(UA_ACCOUNTS.filter((row) => row.active === true)).toHaveLength(332);
    expect(UA_TAX_GROUPS).toHaveLength(7);
    expect(UA_TAXES).toHaveLength(13);
    expect(UA_TAXES.filter((tax) => tax.repartitionLines.length > 0)).toHaveLength(12);
    expect(UA_TAXES.reduce((n, tax) => n + tax.repartitionLines.length, 0)).toBe(48);
    expect(UA_ACCOUNT_TAGS).toHaveLength(1);
    expect(UA_COUNTS).toEqual({
      accountRows: 383,
      accountGroups: 51,
      activeAccounts: 332,
      taxGroups: 7,
      taxes: 13,
      taxesWithRepartition: 12,
      repartitionLines: 48,
      accountTags: 1,
      accountTagLinks: 1,
    });
    expect(UA_PROVENANCE.odooCommit).toBe('67611077d3ee');
  });

  test('account xmlids are unique and every parent exists', () => {
    const ids = new Set(UA_ACCOUNTS.map((row) => row.xmlid));
    expect(ids.size).toBe(UA_ACCOUNTS.length);
    for (const row of UA_ACCOUNTS) {
      if (row.parentXmlid) expect(ids.has(row.parentXmlid)).toBe(true);
    }
  });

  test('active accounts all carry a unique code; the inactive rows are groups', () => {
    const active = UA_ACCOUNTS.filter((row) => row.active === true);
    const groups = UA_ACCOUNTS.filter((row) => row.active === false);
    expect(active.every((row) => row.code !== null)).toBe(true);
    expect(new Set(active.map((row) => row.code)).size).toBe(332);
    expect(groups.every((row) => row.xmlid.startsWith('account_group_ua_psbo_'))).toBe(true);
    expect(groups.every((row) => row.reconcile === null)).toBe(true);
  });

  test('names keep the base text and the uk_UA translation, commas included', () => {
    const byId = new Map(UA_ACCOUNTS.map((row) => [row.xmlid, row]));
    expect(byId.get('ua_psbp_106')?.name).toEqual({
      en_US: 'Tools, appliances and inventory',
      uk_UA: 'Інструменти, прилади та інвентар',
    });
    expect(byId.get('ua_psbp_381')?.name.en_US).toBe('For arrears for goods, works, and services');
    expect(UA_ACCOUNTS.every((row) => row.name.en_US && row.name.uk_UA)).toBe(true);
  });

  test('the VAT account tag is applied to exactly account 6412', () => {
    expect(UA_ACCOUNT_TAGS).toEqual([
      {
        xmlid: 'l10n_ua.acc_tag_vat',
        name: { en_US: 'VAT', uk_UA: 'ПДВ' },
        applicability: 'accounts',
      },
    ]);
    const tagged = UA_ACCOUNTS.filter((row) => row.tagXmlids.length > 0);
    expect(tagged.map((row) => row.xmlid)).toEqual(['ua_psbp_6412']);
    expect(tagged[0]?.tagXmlids).toEqual(['l10n_ua.acc_tag_vat']);
  });

  test('tax rows keep the exact CSV decimal text and the group links', () => {
    const byId = new Map(UA_TAXES.map((tax) => [tax.xmlid, tax]));
    expect(byId.get('sale_tax_template_vat20_psbo')).toMatchObject({
      sequence: 9,
      name: { en_US: '20%', uk_UA: 'Реалізація ПДВ 20%' },
      invoiceLabel: { en_US: '20%', uk_UA: '+ ПДВ 20%' },
      amount: '20.0',
      amountType: 'percent',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'tax_group_vat20',
    });
    expect(UA_TAXES.every((tax) => typeof tax.amount === 'string')).toBe(true);
    expect(UA_TAXES.every((tax) => tax.amountType === 'percent')).toBe(true);
    expect(UA_TAXES.every((tax) => tax.description === null)).toBe(true);
  });

  test('sale taxes post to 6432 and purchase taxes to 6442', () => {
    const taxLines = (taxUse: string): string[] =>
      UA_TAXES.filter((tax) => tax.typeTaxUse === taxUse)
        .flatMap((tax) => tax.repartitionLines)
        .flatMap((line) => (line.accountXmlid ? [line.accountXmlid] : []));
    expect(new Set(taxLines('sale'))).toEqual(new Set(['ua_psbp_6432']));
    expect(new Set(taxLines('purchase'))).toEqual(new Set(['ua_psbp_6442']));
    const accountIds = new Set(UA_ACCOUNTS.map((row) => row.xmlid));
    for (const line of UA_TAXES.flatMap((tax) => tax.repartitionLines)) {
      if (line.accountXmlid) expect(accountIds.has(line.accountXmlid)).toBe(true);
    }
  });

  test('the 0%/exempt/not-VAT taxes carry no group; the 15% tax has no lines', () => {
    const noGroup = UA_TAXES.filter((tax) => tax.taxGroupXmlid === null)
      .map((tax) => tax.xmlid)
      .sort();
    expect(noGroup).toEqual([
      'purchase_tax_template_vat0_psbo',
      'purchase_tax_template_vat_free_psbo',
      'purchase_tax_template_vat_not_psbo',
      'sale_tax_template_vat0_psbo',
      'sale_tax_template_vat_free_psbo',
      'sale_tax_template_vat_not_psbo',
      'simple_tax_sale_15_psbo',
    ]);
    const simple = UA_TAXES.find((tax) => tax.xmlid === 'simple_tax_sale_15_psbo');
    expect(simple?.name.en_US).toBe('15%');
    expect(simple?.amount).toBe('0.0');
    expect(simple?.repartitionLines).toEqual([]);
    const groupIds = new Set(UA_TAX_GROUPS.map((group) => group.xmlid));
    for (const tax of UA_TAXES) {
      if (tax.taxGroupXmlid) expect(groupIds.has(tax.taxGroupXmlid)).toBe(true);
    }
  });

  test('all seven tax groups belong to Ukraine', () => {
    expect(UA_TAX_GROUPS.every((group) => group.countryCode === 'UA')).toBe(true);
    expect(UA_TAX_GROUPS.map((group) => group.xmlid)).toEqual([
      'tax_group_vat20',
      'tax_group_vat15',
      'tax_group_vat14',
      'tax_group_vat7',
      'tax_group_vat0',
      'tax_group_vat_free',
      'tax_group_not_vat',
    ]);
  });
});
