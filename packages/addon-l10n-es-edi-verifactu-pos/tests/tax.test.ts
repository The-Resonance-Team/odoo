import { describe, expect, test } from 'bun:test';

import {
  flattenTaxesHierarchy,
  posTaxApplicability,
  taxApplicability,
  type TaxLike,
} from '@odoo/addon-l10n-es-edi-verifactu-pos';

function tax(overrides: Partial<TaxLike> & { id: number }): TaxLike {
  return { sequence: 1, amountType: 'percent', ...overrides };
}

describe('flatten_taxes_hierarchy', () => {
  // account/models/account_tax.py:877-903, 4863-4864
  test('group taxes are replaced by their sorted children', () => {
    const childA = tax({ id: 10, sequence: 3 });
    const childB = tax({ id: 11, sequence: 2 });
    const group = tax({
      id: 1,
      sequence: 1,
      amountType: 'group',
      childrenTaxIds: [childA, childB],
    });
    const plain = tax({ id: 2, sequence: 2 });
    expect(flattenTaxesHierarchy([plain, group]).map((t) => t.id)).toEqual([11, 10, 2]);
  });

  test('taxes are sorted by (sequence, id) and duplicates are removed by id', () => {
    const second = tax({ id: 7, sequence: 2 });
    const first = tax({ id: 9, sequence: 2 });
    const earliest = tax({ id: 3, sequence: 1 });
    expect(flattenTaxesHierarchy([second, first, earliest, second]).map((t) => t.id)).toEqual([
      3, 7, 9,
    ]);
  });
});

describe('_l10n_es_get_applicability', () => {
  // l10n_es/models/account_tax.py:88-96
  test('the first main tax decides', () => {
    expect(
      taxApplicability([
        tax({ id: 1, l10nEsType: 'retencion', l10nEsApplicability: '02' }),
        tax({ id: 2, l10nEsType: 'sujeto', l10nEsApplicability: '01' }),
        tax({ id: 3, l10nEsType: 'exento', l10nEsApplicability: '03' }),
      ]),
    ).toBe('01');
  });

  test('no main tax or an unset applicability is null', () => {
    expect(taxApplicability([tax({ id: 1, l10nEsType: 'retencion' })])).toBeNull();
    expect(taxApplicability([tax({ id: 1, l10nEsType: 'sujeto' })])).toBeNull();
  });
});

describe('POS tax applicability', () => {
  // l10n_es_edi_verifactu_pos/models/pos_order.py:97-108
  test('nothing without Veri*Factu', () => {
    expect(
      posTaxApplicability({
        verifactuRequired: false,
        lineTaxes: [tax({ id: 1, l10nEsType: 'sujeto' })],
      }),
    ).toBeNull();
  });

  test('the first main tax applicability, with the 05 fallback', () => {
    expect(
      posTaxApplicability({
        verifactuRequired: true,
        lineTaxes: [tax({ id: 1, l10nEsType: 'sujeto', l10nEsApplicability: '03' })],
      }),
    ).toBe('03');
    expect(posTaxApplicability({ verifactuRequired: true, lineTaxes: [] })).toBe('05');
  });
});
