import { describe, expect, test } from 'bun:test';

import {
  MT_MIGRATION_TAG_NAMES,
  MT_TAG_NAMES,
  MT_TAG_REPLACEMENTS,
  mtApplicableTagReplacements,
  mtMigrationTaxSelections,
} from '@odoo/addon-l10n-mt';

const company1 = mtMigrationTaxSelections(1);
const allTaxes = company1.flatMap((s) => s.taxXmlids);
const allTags = [...MT_MIGRATION_TAG_NAMES];

describe('MT 1.1 tax-grid migration plan (post-fix-tax-grid-tags.py)', () => {
  test('company-scoped sale taxes: 7% G/S and 5% G/S', () => {
    expect(company1).toEqual([
      {
        rate: 7,
        taxXmlids: ['account.1_VAT_S_IN_MT_7_G', 'account.1_VAT_S_IN_MT_7_S'],
      },
      {
        rate: 5,
        taxXmlids: ['account.1_VAT_S_IN_MT_5_G', 'account.1_VAT_S_IN_MT_5_S'],
      },
    ]);
    expect(mtMigrationTaxSelections(42)[0]?.taxXmlids[0]).toBe('account.42_VAT_S_IN_MT_7_G');
  });

  test('four rewrites in call order: 7% tax, 7% base, 5% tax, 5% base', () => {
    expect(MT_TAG_REPLACEMENTS).toEqual([
      { rate: 7, isBase: false, oldTagName: 'III.1_tax', newTagName: 'III.2_tax' },
      { rate: 7, isBase: true, oldTagName: 'III.1_base', newTagName: 'III.2_base' },
      { rate: 5, isBase: false, oldTagName: 'III.1_tax', newTagName: 'III.3_tax' },
      { rate: 5, isBase: true, oldTagName: 'III.1_base', newTagName: 'III.3_base' },
    ]);
  });

  test('the six tag names are the ones the tax bundle ships', () => {
    expect(MT_MIGRATION_TAG_NAMES).toHaveLength(6);
    for (const name of MT_MIGRATION_TAG_NAMES) expect(MT_TAG_NAMES).toContain(name);
  });

  test('full availability applies all four rewrites', () => {
    expect(
      mtApplicableTagReplacements(company1, {
        availableTaxXmlids: allTaxes,
        availableTagNames: allTags,
      }),
    ).toEqual([
      {
        rate: 7,
        isBase: false,
        oldTagName: 'III.1_tax',
        newTagName: 'III.2_tax',
        taxXmlids: ['account.1_VAT_S_IN_MT_7_G', 'account.1_VAT_S_IN_MT_7_S'],
      },
      {
        rate: 7,
        isBase: true,
        oldTagName: 'III.1_base',
        newTagName: 'III.2_base',
        taxXmlids: ['account.1_VAT_S_IN_MT_7_G', 'account.1_VAT_S_IN_MT_7_S'],
      },
      {
        rate: 5,
        isBase: false,
        oldTagName: 'III.1_tax',
        newTagName: 'III.3_tax',
        taxXmlids: ['account.1_VAT_S_IN_MT_5_G', 'account.1_VAT_S_IN_MT_5_S'],
      },
      {
        rate: 5,
        isBase: true,
        oldTagName: 'III.1_base',
        newTagName: 'III.3_base',
        taxXmlids: ['account.1_VAT_S_IN_MT_5_G', 'account.1_VAT_S_IN_MT_5_S'],
      },
    ]);
  });

  test('a missing tax drops only its rate rows, as env.ref(raise_if_not_found=False)', () => {
    const available = allTaxes.filter((x) => !x.includes('_MT_7_'));
    const applied = mtApplicableTagReplacements(company1, {
      availableTaxXmlids: available,
      availableTagNames: allTags,
    });
    expect(applied.map((r) => r.rate)).toEqual([5, 5]);
  });

  test('two Malta companies union their taxes, as tax_7 |= tax', () => {
    const twoCompanies = [...company1, ...mtMigrationTaxSelections(2)];
    const applied = mtApplicableTagReplacements(twoCompanies, {
      availableTaxXmlids: twoCompanies.flatMap((s) => s.taxXmlids),
      availableTagNames: allTags,
    });
    expect(applied[0]?.taxXmlids).toEqual([
      'account.1_VAT_S_IN_MT_7_G',
      'account.1_VAT_S_IN_MT_7_S',
      'account.2_VAT_S_IN_MT_7_G',
      'account.2_VAT_S_IN_MT_7_S',
    ]);
  });

  test('one existing tax of a rate keeps the whole rate selection', () => {
    const applied = mtApplicableTagReplacements(company1, {
      availableTaxXmlids: ['account.1_VAT_S_IN_MT_7_S'],
      availableTagNames: allTags,
    });
    expect(applied).toHaveLength(2);
    expect(applied[0]?.taxXmlids).toEqual(['account.1_VAT_S_IN_MT_7_S']);
  });

  test('a missing old or new tag drops the rewrite, as _replace_tags_sql returns 0', () => {
    const noNewTag = allTags.filter((x) => x !== 'III.2_tax');
    const applied = mtApplicableTagReplacements(company1, {
      availableTaxXmlids: allTaxes,
      availableTagNames: noNewTag,
    });
    expect(applied.map((r) => [r.rate, r.isBase])).toEqual([
      [7, true],
      [5, false],
      [5, true],
    ]);
  });

  test('no tags or no taxes applies nothing', () => {
    expect(
      mtApplicableTagReplacements(company1, {
        availableTaxXmlids: allTaxes,
        availableTagNames: [],
      }),
    ).toEqual([]);
    expect(
      mtApplicableTagReplacements(company1, {
        availableTaxXmlids: [],
        availableTagNames: allTags,
      }),
    ).toEqual([]);
  });
});
