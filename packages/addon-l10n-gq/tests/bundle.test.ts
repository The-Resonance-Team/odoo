import { describe, expect, test } from 'bun:test';

import {
  GQ_BUNDLE,
  GQ_PROVENANCE,
  GQ_SYSCEBNL_BUNDLE,
  GQ_TEMPLATE_CODES,
  gqTemplateBundle,
  type GqTemplateBundle,
} from '@odoo/addon-l10n-gq';

const templates: readonly (readonly [string, GqTemplateBundle])[] = [
  ['gq', GQ_BUNDLE],
  ['gq_syscebnl', GQ_SYSCEBNL_BUNDLE],
];

const taxOf = (bundle: GqTemplateBundle, xmlid: string) => {
  const found = bundle.taxes.find((tax) => tax.xmlid === xmlid);
  if (!found) throw new Error(`missing tax ${xmlid}`);
  return found;
};

describe('GQ bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('exposes exactly the two GQ chart templates', () => {
    expect(GQ_TEMPLATE_CODES).toEqual(['gq', 'gq_syscebnl']);
    expect(gqTemplateBundle('gq')).toBe(GQ_BUNDLE);
    expect(gqTemplateBundle('gq_syscebnl')).toBe(GQ_SYSCEBNL_BUNDLE);
  });

  test('each template carries the audited CSV counts', () => {
    for (const [, bundle] of templates) {
      expect(bundle.taxGroups).toHaveLength(4);
      expect(bundle.fiscalPositions).toHaveLength(2);
      expect(bundle.taxes).toHaveLength(10);
      expect(bundle.taxes.reduce((n, tax) => n + tax.repartitionLines.length, 0)).toBe(40);
      expect(bundle.tagNames).toHaveLength(12);
      expect(bundle.taxes.reduce((n, tax) => n + tax.fiscalPositionXmlids.length, 0)).toBe(10);
      expect(bundle.taxes.reduce((n, tax) => n + tax.originalTaxXmlids.length, 0)).toBe(6);
    }
  });

  test('tag names are the distinct repartition tags in first-seen order', () => {
    for (const [, bundle] of templates) {
      const seen: string[] = [];
      for (const tax of bundle.taxes) {
        for (const line of tax.repartitionLines) {
          for (const tag of line.tagNames) if (!seen.includes(tag)) seen.push(tag);
        }
      }
      expect(bundle.tagNames).toEqual(seen);
      expect([...bundle.tagNames].sort()).toEqual([
        'base_15',
        'base_30',
        'base_6',
        'export',
        'import_base',
        'purc_base',
        'purc_exempt',
        'purc_tax',
        'sale_exempt',
        'tax_15',
        'tax_30',
        'tax_6',
      ]);
    }
  });

  test('every tax is a percent tax with exact decimal amounts', () => {
    for (const [, bundle] of templates) {
      expect(bundle.taxes.every((tax) => tax.amountType === 'percent')).toBe(true);
      expect(new Set(bundle.taxes.map((tax) => tax.amount))).toEqual(
        new Set(['0.0', '6.0', '15.0', '30.0']),
      );
      expect(
        bundle.taxes.every((tax) =>
          tax.repartitionLines.every((line) => line.factorPercent === '100'),
        ),
      ).toBe(true);
      expect(
        bundle.taxes.every((tax) => tax.typeTaxUse === 'sale' || tax.typeTaxUse === 'purchase'),
      ).toBe(true);
    }
  });

  test('each tax has invoice and refund base/tax lines', () => {
    for (const [, bundle] of templates) {
      for (const tax of bundle.taxes) {
        expect(
          tax.repartitionLines.map((line) => `${line.documentType}:${line.repartitionType}`),
        ).toEqual(['invoice:base', 'invoice:tax', 'refund:base', 'refund:tax']);
      }
    }
    const sale15 = taxOf(GQ_BUNDLE, 'tva_sale_15');
    expect(sale15.repartitionLines.map((line) => line.tagNames)).toEqual([
      ['base_15'],
      ['tax_15'],
      ['base_15'],
      ['tax_15'],
    ]);
    expect(sale15.repartitionLines.map((line) => line.accountXmlid)).toEqual([
      null,
      'pcg_4431',
      null,
      'pcg_4431',
    ]);
  });

  test('tax groups carry the Spanish CSV names and the computed GQ country', () => {
    expect(GQ_BUNDLE.taxGroups.map((group) => group.xmlid)).toEqual([
      'tax_group_0',
      'tax_group_6',
      'tax_group_15',
      'tax_group_30',
    ]);
    expect(GQ_BUNDLE.taxGroups[2]?.name).toEqual({ en_US: 'VAT 15%', es_ES: 'I.V.A. 15%' });
    for (const [, bundle] of templates) {
      expect(bundle.taxGroups.every((group) => group.countryCode === 'GQ')).toBe(true);
    }
  });

  test('fiscal positions: National on GQ, International without a country', () => {
    for (const [, bundle] of templates) {
      expect(
        bundle.fiscalPositions.map((position) => [
          position.sequence,
          position.autoApply,
          position.vatRequired,
          position.countryCode,
        ]),
      ).toEqual([
        [1, true, false, 'GQ'],
        [3, true, false, null],
      ]);
    }
  });

  test('tax alternatives and fiscal-position links are carried verbatim', () => {
    expect(taxOf(GQ_BUNDLE, 'tva_export_0').originalTaxXmlids).toEqual([
      'tva_sale_6',
      'tva_sale_15',
      'tva_sale_30',
    ]);
    expect(taxOf(GQ_BUNDLE, 'tva_import_0').originalTaxXmlids).toEqual([
      'tva_purchase_6',
      'tva_purchase_15',
      'tva_purchase_30',
    ]);
    expect(taxOf(GQ_SYSCEBNL_BUNDLE, 'syscebnl_tva_import_0').originalTaxXmlids).toEqual([
      'syscebnl_tva_purchase_30',
      'syscebnl_tva_purchase_15',
      'syscebnl_tva_purchase_6',
    ]);
    expect(taxOf(GQ_BUNDLE, 'tva_export_0').fiscalPositionXmlids).toEqual([
      'fiscal_position_template_2',
    ]);
  });

  test('repartition accounts are l10n_syscohada chart xmlids, not bundle rows', () => {
    const accounts = (bundle: GqTemplateBundle) =>
      new Set(
        bundle.taxes.flatMap((tax) =>
          tax.repartitionLines.flatMap((line) =>
            line.accountXmlid === null ? [] : [line.accountXmlid],
          ),
        ),
      );
    expect([...accounts(GQ_BUNDLE)].sort()).toEqual(['pcg_4431', 'pcg_4452']);
    expect([...accounts(GQ_SYSCEBNL_BUNDLE)].sort()).toEqual(['syscebnl_443', 'syscebnl_445']);
  });

  test('records the pinned provenance', () => {
    expect(GQ_PROVENANCE.module).toBe('l10n_gq');
    expect(GQ_PROVENANCE.odooCommit).toBe('67611077d3ee');
    expect(GQ_PROVENANCE.sources).toHaveLength(6);
  });
});
