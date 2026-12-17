// Public entry point: pure ports of Odoo 20 product_matrix template values
// (combination count and warning, grid header cell, matrix rows).
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/product-matrix.md maps every method to ported, gap or out of scope.

export type {
  GridHeaderCell,
  GridHeaderCellOptions,
  MatrixAttributeLine,
  MatrixAttributeValue,
  MatrixTemplateSize,
  TemplateMatrix,
  TemplateMatrixCell,
  TemplateMatrixInput,
  TemplateMatrixRowCell,
  TooManyCombinationsWarning,
} from './lib/product-matrix';
export {
  buildTemplateMatrix,
  computeMatrixCombinationCount,
  gridHeaderCell,
  MATRIX_COMBINATION_LIMIT,
  planTooManyCombinationsWarning,
} from './lib/product-matrix';
