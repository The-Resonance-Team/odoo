// Public entry point: pure ports of Odoo 20 purchase_product_matrix. The
// purchase order records, the grid dialog and its JavaScript services stay
// with the caller. Implementation lives in lib/ and is private
// (packages/README.md). docs/diff/purchase_product_matrix.md maps every method
// to ported, gap or out of scope.

export type {
  GridApplicationAction,
  GridApplicationInput,
  GridApplicationPlan,
  GridAttributeValue,
  GridCreateLineAction,
  GridOrderLine,
  GridRemoveLinesAction,
  GridSetQuantityAction,
  GridZeroLinesAction,
  ResolvedGridCell,
} from './lib/apply-grid';
export { MULTIPLE_PURCHASE_LINES_ERROR, planGridApplication } from './lib/apply-grid';

export type { PurchaseMatrixFieldSpec, PurchaseMatrixFieldType } from './lib/fields';
export { PURCHASE_ORDER_LINE_MATRIX_FIELDS, PURCHASE_ORDER_MATRIX_FIELDS } from './lib/fields';

export type {
  GridCellChange,
  GridMatrixWire,
  GridMatrixWireHeaderCell,
  GridMatrixWireQuantityCell,
  GridMatrixWireRow,
  GridPayload,
  GridSetupPlan,
} from './lib/grid';
export {
  decodeGridMatrix,
  decodeGridPayload,
  encodeGridMatrix,
  mustDeleteDatePlanned,
  planGridSetup,
  shouldApplyGrid,
} from './lib/grid';

export type { MatrixOrderLine, ReportOrderLine } from './lib/matrix-quantities';
export { buildReportMatrices, fillMatrixQuantities } from './lib/matrix-quantities';

export type {
  MatrixFieldPlan,
  ProductTemplateUpdateInput,
  SingleVariantResult,
} from './lib/product-field';
export {
  planEditConfiguration,
  planProductTemplateUpdate,
  shouldShowConfigurationButton,
} from './lib/product-field';
