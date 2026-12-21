import { describe, expect, test } from 'bun:test';

import {
  flattenItTaxHierarchy,
  itFilterKind,
  itIsSplitPayment,
  itTaxTagNames,
  type ItTaxNode,
} from '@odoo/addon-l10n-it';

const node = (
  id: number,
  sequence: number,
  amount = '22.0',
  amountType = 'percent',
  children?: readonly ItTaxNode[],
): ItTaxNode => ({ id, sequence, amount, amountType, children });

const ids = (taxes: readonly ItTaxNode[]): number[] => taxes.map((tax) => tax.id);

describe('flattenItTaxHierarchy (account_tax.py:877-903)', () => {
  test('replaces a group by its sorted children and sorts the top level', () => {
    const a = node(2, 20);
    const b = node(3, 30);
    const group = node(1, 10, '0.0', 'group', [b, a]);
    const c = node(4, 40);
    expect(ids(flattenItTaxHierarchy([c, group]))).toEqual([2, 3, 4]);
  });

  test('keeps the first occurrence of a tax reachable twice', () => {
    const a = node(2, 20);
    const b = node(3, 30);
    const group = node(1, 10, '0.0', 'group', [a, b]);
    expect(ids(flattenItTaxHierarchy([a, group]))).toEqual([2, 3]);
  });

  test('flattens one level only, like Odoo', () => {
    const leaf = node(3, 30);
    const inner = node(2, 20, '0.0', 'group', [leaf]);
    const outer = node(1, 10, '0.0', 'group', [inner]);
    expect(ids(flattenItTaxHierarchy([outer]))).toEqual([2]);
  });

  test('breaks sequence ties by id', () => {
    expect(ids(flattenItTaxHierarchy([node(9, 10), node(4, 10), node(7, 10)]))).toEqual([4, 7, 9]);
  });
});

describe('itFilterKind (l10n_it account_tax.py:50-55)', () => {
  test('vat keeps flattened taxes whose amount rounds to >= 0 at 2 digits', () => {
    const taxes = [
      node(1, 10, '22.0'),
      node(2, 20, '-10.0'),
      node(3, 30, '0.0'),
      node(4, 40, '4.999'),
      node(5, 50, '0.004'),
      node(6, 60, '-0.004'),
      node(7, 70, '-0.005'),
    ];
    expect(ids(itFilterKind(taxes, 'vat'))).toEqual([1, 3, 4, 5, 6]);
  });

  test('any other kind is the empty set', () => {
    expect(itFilterKind([node(1, 10)], 'withholding')).toEqual([]);
    expect(itFilterKind([node(1, 10)], '')).toEqual([]);
  });
});

describe('itTaxTagNames and itIsSplitPayment (l10n_it account_tax.py:57-75)', () => {
  const tax = {
    repartitionLines: [
      {
        repartitionType: 'base',
        documentType: 'invoice',
        tagNames: ['02'],
        accountXmlid: null,
        factorPercent: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'invoice',
        tagNames: ['4v', '02'],
        accountXmlid: null,
        factorPercent: null,
      },
      {
        repartitionType: 'base',
        documentType: 'refund',
        tagNames: ['03'],
        accountXmlid: null,
        factorPercent: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'refund',
        tagNames: ['5v'],
        accountXmlid: null,
        factorPercent: null,
      },
    ],
  };

  test('selects repartition type and document type, deduplicating tags', () => {
    expect(itTaxTagNames(tax, { repartitionType: 'tax' })).toEqual(['4v', '02']);
    expect(itTaxTagNames(tax, { repartitionType: 'base' })).toEqual(['02']);
    expect(itTaxTagNames(tax, { repartitionType: 'tax', isRefund: true })).toEqual(['5v']);
    expect(itTaxTagNames(tax, { repartitionType: 'base', isRefund: true })).toEqual(['03']);
  });

  test('split payment needs tax tags intersecting the VE38 tags', () => {
    expect(itIsSplitPayment({ taxTagNames: ['02', '4v'], ve38TagNames: ['ve38', '4v'] })).toBe(
      true,
    );
    expect(itIsSplitPayment({ taxTagNames: ['02'], ve38TagNames: ['ve38'] })).toBe(false);
  });

  test('no tax tags or no VE38 line means no split payment', () => {
    expect(itIsSplitPayment({ taxTagNames: [], ve38TagNames: ['ve38'] })).toBe(false);
    expect(itIsSplitPayment({ taxTagNames: ['ve38'], ve38TagNames: null })).toBe(false);
    expect(itIsSplitPayment({ taxTagNames: ['ve38'], ve38TagNames: [] })).toBe(false);
  });
});
