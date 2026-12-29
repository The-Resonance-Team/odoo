import { describe, expect, test } from 'bun:test';

import { buildReportMatrices, fillMatrixQuantities } from '../index';

import type { MatrixOrderLine, ReportOrderLine } from '../index';
import type { TemplateMatrix } from '@odoo/addon-product-matrix';

// Odoo source: odoo-old/addons/purchase_product_matrix/models/purchase.py:115-154.

const matrix: TemplateMatrix = {
  header: [{ name: '' }, { name: 'A' }],
  matrix: [
    [{ name: 'X' }, { ptavIds: [1, 3], qty: 0, isPossibleCombination: true }],
    [{ name: 'Y' }, { ptavIds: [2, 3], qty: 0, isPossibleCombination: true }],
  ],
};

const line = (
  id: number,
  productTemplateId: number,
  productTemplateAttributeValueIds: readonly number[],
  productNoVariantAttributeValueIds: readonly number[],
  productQty: number,
): MatrixOrderLine => ({
  id,
  productTemplateId,
  productTemplateAttributeValueIds,
  productNoVariantAttributeValueIds,
  productQty,
});

describe('fillMatrixQuantities (_get_matrix, purchase.py:115-136)', () => {
  test('a cell takes the summed quantity of the matching lines', () => {
    const filled = fillMatrixQuantities(matrix, 1, [
      line(1, 1, [1], [3], 2),
      line(2, 1, [1], [3], 3.5),
      line(3, 1, [2], [3], 4),
      line(4, 2, [1], [3], 100),
    ]);
    expect(filled.matrix[0]?.[1]).toEqual({
      ptavIds: [1, 3],
      qty: 5.5,
      isPossibleCombination: true,
    });
    expect(filled.matrix[1]?.[1]).toEqual({
      ptavIds: [2, 3],
      qty: 4,
      isPossibleCombination: true,
    });
  });

  test('has_ptavs sorts pnav + ptav before comparing', () => {
    const filled = fillMatrixQuantities(matrix, 1, [line(1, 1, [3], [1], 2)]);
    expect(filled.matrix[0]?.[1]).toEqual({
      ptavIds: [1, 3],
      qty: 2,
      isPossibleCombination: true,
    });
  });

  test('no matching line leaves the cell quantity', () => {
    const filled = fillMatrixQuantities(matrix, 1, [line(1, 1, [], [], 9)]);
    expect(filled.matrix[0]?.[1]).toEqual({
      ptavIds: [1, 3],
      qty: 0,
      isPossibleCombination: true,
    });
  });

  test('the input matrix is not mutated', () => {
    fillMatrixQuantities(matrix, 1, [line(1, 1, [1], [3], 2)]);
    expect(matrix.matrix[0]?.[1]).toEqual({
      ptavIds: [1, 3],
      qty: 0,
      isPossibleCombination: true,
    });
  });

  test('the summed quantity uses CPython 3.12 compensated sum', () => {
    const filled = fillMatrixQuantities(matrix, 1, [
      line(1, 1, [1], [3], 1e16),
      line(2, 1, [1], [3], 1),
      line(3, 1, [1], [3], -1e16),
    ]);
    expect(filled.matrix[0]?.[1]).toEqual({
      ptavIds: [1, 3],
      qty: 1,
      isPossibleCombination: true,
    });
  });
});

describe('buildReportMatrices (get_report_matrixes, purchase.py:138-154)', () => {
  const row = (qty: number): TemplateMatrix['matrix'][number] => [
    { name: 'X' },
    { ptavIds: [1], qty, isPossibleCombination: true },
  ];
  const matrices = new Map<number, TemplateMatrix>([
    [1, { header: [{ name: '' }], matrix: [row(0), row(2), [{ name: 'Y' }], row(-1)] }],
    [2, { header: [{ name: '' }], matrix: [row(1)] }],
  ]);

  const reportLine = (
    productTemplateId: number,
    isConfigurableProduct: boolean,
  ): ReportOrderLine => ({ productTemplateId, isConfigurableProduct });

  test('one matrix per configurable template with more than one line, zero rows dropped', () => {
    const calls: number[] = [];
    const result = buildReportMatrices(
      [
        reportLine(1, true),
        reportLine(1, true),
        reportLine(2, true),
        reportLine(3, false),
        reportLine(3, false),
        reportLine(1, true),
      ],
      (templateId) => {
        calls.push(templateId);
        return matrices.get(templateId) ?? { header: [], matrix: [] };
      },
    );
    expect(calls).toEqual([1]);
    expect(result).toHaveLength(1);
    expect(result[0]?.header).toEqual([{ name: '' }]);
    expect(result[0]?.matrix).toEqual([row(2), row(-1)]);
  });

  test('a template with one line is not reported even when configurable', () => {
    expect(buildReportMatrices([reportLine(2, true)], () => matrix)).toEqual([]);
  });

  test('a non-configurable template is not reported', () => {
    expect(buildReportMatrices([reportLine(3, false), reportLine(3, false)], () => matrix)).toEqual(
      [],
    );
  });
});
