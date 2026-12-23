import { describe, expect, test } from 'bun:test';

import {
  fillMatrixQuantities,
  matchesAttributeCombination,
  planReportMatrices,
  REPORT_GRIDS_DEFAULT,
} from '../index';

import type { MatrixOrderLine, ReportMatrixOptions, ReportMatrixOrderLine } from '../index';
import type { TemplateMatrix, TemplateMatrixCell } from '@odoo/addon-product-matrix';

// Odoo source: odoo-old/addons/sale_product_matrix/models/sale_order.py:135-191.
// The addon ships no tests/ directory, so the cases are derived from the source.

const header = (name: string) => ({ name });

const matrixCell = (ptavIds: number[], qty = 0): TemplateMatrixCell => ({
  ptavIds,
  qty,
  isPossibleCombination: true,
});

const matrix = (rows: TemplateMatrix['matrix']): TemplateMatrix => ({
  header: [header('')],
  matrix: rows,
});

const line = (overrides: Partial<MatrixOrderLine> = {}): MatrixOrderLine => ({
  id: 1,
  productTemplateId: 7,
  productTemplateAttributeValueIds: [],
  noVariantAttributeValueIds: [],
  productUomQty: 0,
  comboItemId: null,
  ...overrides,
});

const reportLine = (overrides: Partial<ReportMatrixOrderLine> = {}): ReportMatrixOrderLine => ({
  ...line(),
  isConfigurableProduct: true,
  productAddMode: 'matrix',
  ...overrides,
});

describe('matchesAttributeCombination (has_ptavs, :143-149)', () => {
  test('sorts the union of no-variant and template values', () => {
    expect(
      matchesAttributeCombination(
        { productTemplateAttributeValueIds: [5, 2], noVariantAttributeValueIds: [9] },
        [2, 5, 9],
      ),
    ).toBe(true);
  });

  test('a different length or value does not match', () => {
    expect(
      matchesAttributeCombination(
        { productTemplateAttributeValueIds: [2], noVariantAttributeValueIds: [] },
        [2, 5],
      ),
    ).toBe(false);
    expect(
      matchesAttributeCombination(
        { productTemplateAttributeValueIds: [2], noVariantAttributeValueIds: [] },
        [3],
      ),
    ).toBe(false);
  });
});

describe('fillMatrixQuantities (_get_matrix, :135-165)', () => {
  test('a matching line fills the cell and leaves the row header', () => {
    const filled = fillMatrixQuantities(
      matrix([[header('X'), matrixCell([1, 3])]]),
      [line({ productTemplateAttributeValueIds: [3, 1], productUomQty: 4 })],
      7,
    );
    expect(filled.matrix[0]?.[0]).toEqual(header('X'));
    expect(filled.matrix[0]?.[1]).toEqual(matrixCell([1, 3], 4));
  });

  test('several matching lines are summed', () => {
    const filled = fillMatrixQuantities(
      matrix([[header('X'), matrixCell([1])]]),
      [
        line({ id: 1, productTemplateAttributeValueIds: [1], productUomQty: 2 }),
        line({ id: 2, productTemplateAttributeValueIds: [1], productUomQty: 3 }),
      ],
      7,
    );
    expect(filled.matrix[0]?.[1]).toEqual(matrixCell([1], 5));
  });

  test('the sum is the CPython compensated sum', () => {
    const filled = fillMatrixQuantities(
      matrix([[header('X'), matrixCell([1])]]),
      [
        line({ id: 1, productTemplateAttributeValueIds: [1], productUomQty: 1e16 }),
        line({ id: 2, productTemplateAttributeValueIds: [1], productUomQty: 1 }),
        line({ id: 3, productTemplateAttributeValueIds: [1], productUomQty: -1e16 }),
      ],
      7,
    );
    expect(filled.matrix[0]?.[1]).toEqual(matrixCell([1], 1));
  });

  test('a combo item matching line leaves the cell at zero', () => {
    const filled = fillMatrixQuantities(
      matrix([[header('X'), matrixCell([1])]]),
      [line({ productTemplateAttributeValueIds: [1], productUomQty: 4, comboItemId: 9 })],
      7,
    );
    expect(filled.matrix[0]?.[1]).toEqual(matrixCell([1], 0));
  });

  test('lines of another template are ignored', () => {
    const filled = fillMatrixQuantities(
      matrix([[header('X'), matrixCell([1])]]),
      [line({ productTemplateId: 8, productTemplateAttributeValueIds: [1], productUomQty: 4 })],
      7,
    );
    expect(filled.matrix[0]?.[1]).toEqual(matrixCell([1], 0));
  });

  test('no order line returns the matrix itself', () => {
    const source = matrix([[header('X'), matrixCell([1])]]);
    expect(fillMatrixQuantities(source, [], 7)).toBe(source);
  });
});

describe('planReportMatrices (get_report_matrixes, :167-191)', () => {
  const optionsSeen: ReportMatrixOptions[] = [];

  const getTemplateMatrix = (templateId: number, options: ReportMatrixOptions): TemplateMatrix => {
    optionsSeen.push(options);
    return matrix([
      [header('X'), matrixCell([templateId])],
      [header('Y'), matrixCell([templateId + 100])],
    ]);
  };

  test('the report_grids default is true', () => {
    expect(REPORT_GRIDS_DEFAULT).toBe(true);
  });

  test('report_grids false returns no matrix', () => {
    expect(
      planReportMatrices({
        reportGrids: false,
        orderLines: [reportLine(), reportLine({ id: 2 })],
        getTemplateMatrix,
      }),
    ).toEqual([]);
  });

  test('a template with one line is skipped', () => {
    expect(planReportMatrices({ orderLines: [reportLine()], getTemplateMatrix })).toEqual([]);
  });

  test('a matrix-mode template with several lines yields only the non-zero rows', () => {
    const result = planReportMatrices({
      orderLines: [
        reportLine({ productTemplateAttributeValueIds: [7], productUomQty: 2 }),
        reportLine({ id: 2, productTemplateAttributeValueIds: [7], productUomQty: 3 }),
      ],
      getTemplateMatrix,
    });
    expect(result).toHaveLength(1);
    expect(result[0]?.matrix).toEqual([[header('X'), matrixCell([7], 5)]]);
  });

  test('the report context is forced when the matrix is built', () => {
    optionsSeen.length = 0;
    planReportMatrices({
      orderLines: [reportLine(), reportLine({ id: 2 })],
      getTemplateMatrix,
    });
    expect(optionsSeen).toEqual([{ showTemplateNameInGrid: true, displayExtraPrice: true }]);
  });

  test('non-configurable lines and configurator-mode templates are skipped', () => {
    expect(
      planReportMatrices({
        orderLines: [
          reportLine({ isConfigurableProduct: false }),
          reportLine({ id: 2, isConfigurableProduct: false }),
        ],
        getTemplateMatrix,
      }),
    ).toEqual([]);
    expect(
      planReportMatrices({
        orderLines: [
          reportLine({ productAddMode: 'configurator' }),
          reportLine({ id: 2, productAddMode: 'configurator' }),
        ],
        getTemplateMatrix,
      }),
    ).toEqual([]);
  });

  test('templates keep the first occurrence order without duplicates', () => {
    const seen: number[] = [];
    const result = planReportMatrices({
      orderLines: [
        reportLine({ productTemplateId: 9, productTemplateAttributeValueIds: [9] }),
        reportLine({ id: 2, productTemplateId: 7, productTemplateAttributeValueIds: [7] }),
        reportLine({ id: 3, productTemplateId: 9, productTemplateAttributeValueIds: [9] }),
        reportLine({ id: 4, productTemplateId: 7, productTemplateAttributeValueIds: [7] }),
      ],
      getTemplateMatrix: (templateId, options) => {
        seen.push(templateId);
        return getTemplateMatrix(templateId, options);
      },
    });
    expect(seen).toEqual([9, 7]);
    expect(result).toHaveLength(2);
  });
});
