// Public entry point: pure ports of Odoo 20 sale_product_matrix product template,
// sale order and JavaScript mixin behavior. Implementation lives in lib/ and is
// private (packages/README.md). docs/diff/sale-product-matrix.md maps every
// method to ported, gap or out of scope.

export type { ProductAddMode } from './lib/product-add-mode';
export {
  computeSingleProductVariantMode,
  PRODUCT_ADD_MODE_DEFAULT,
  PRODUCT_ADD_MODE_FIELD_STRING,
  PRODUCT_ADD_MODE_HELP,
  PRODUCT_ADD_MODE_SELECTION,
} from './lib/product-add-mode';

export type { ProductConfiguratorKind } from './lib/sale-product-mixin';
export {
  PRODUCT_ADD_MODE_FIELD_DEPENDENCY,
  selectProductConfigurator,
} from './lib/sale-product-mixin';

export type {
  AttributeCreateVariant,
  CombinationAttributeValue,
  GridApplicationInput,
  GridCellChange,
  GridLineAction,
  GridLoadPlan,
  GridNewLineValues,
  GridOrderLine,
  GridPayload,
} from './lib/grid';
export {
  encodeGrid,
  GRID_UPDATE_DEFAULT,
  MultipleSaleLinesError,
  parseGrid,
  planGridApplication,
  planGridLoad,
  splitCombination,
} from './lib/grid';

export type {
  MatrixOrderLine,
  ReportMatricesInput,
  ReportMatrixOptions,
  ReportMatrixOrderLine,
} from './lib/matrix';
export {
  fillMatrixQuantities,
  matchesAttributeCombination,
  planReportMatrices,
  REPORT_GRIDS_DEFAULT,
} from './lib/matrix';
