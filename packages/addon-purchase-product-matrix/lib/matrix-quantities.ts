// Pure port of the quantity bookkeeping of `_get_matrix` and the reporting
// filter of `get_report_matrixes` (purchase.py:115-154).
//
// `_get_template_matrix` itself is addon-product-matrix's buildTemplateMatrix;
// the company/currency context and `show_template_name_in_grid` stay with the
// caller.
//
// Sources:
//   odoo-old/addons/purchase_product_matrix/models/purchase.py:115-154

import { pythonSum } from '@odoo/pkg-tax/python-sum';

import type { TemplateMatrix, TemplateMatrixRowCell } from '@odoo/addon-product-matrix';

/** A purchase.order.line as _get_matrix reads it. */
export interface MatrixOrderLine {
  readonly id: number;
  readonly productTemplateId: number;
  /** product_template_attribute_value_ids, as ids. */
  readonly productTemplateAttributeValueIds: readonly number[];
  /** product_no_variant_attribute_value_ids, as ids. */
  readonly productNoVariantAttributeValueIds: readonly number[];
  readonly productQty: number;
}

/** `has_ptavs` (:116-121): sorted(pnav + ptav) equals the sorted cell ids. */
function hasPtavs(line: MatrixOrderLine, sortedAttributeIds: readonly number[]): boolean {
  const attributeValueIds = [
    ...line.productNoVariantAttributeValueIds,
    ...line.productTemplateAttributeValueIds,
  ].sort((first, second) => first - second);
  return (
    attributeValueIds.length === sortedAttributeIds.length &&
    attributeValueIds.every((id, index) => id === sortedAttributeIds[index])
  );
}

/**
 * _get_matrix (:115-136): fills each quantity cell with the summed quantity of
 * the template's order lines whose combined attribute value ids match. Header
 * cells and the input matrix are left untouched.
 */
export function fillMatrixQuantities(
  matrix: TemplateMatrix,
  productTemplateId: number,
  orderLines: readonly MatrixOrderLine[],
): TemplateMatrix {
  const templateLines = orderLines.filter((line) => line.productTemplateId === productTemplateId);
  return {
    header: matrix.header,
    matrix: matrix.matrix.map((row) =>
      row.map((cell): TemplateMatrixRowCell => {
        if (!('ptavIds' in cell)) return cell;
        const matchingLines = templateLines.filter((line) => hasPtavs(line, cell.ptavIds));
        if (matchingLines.length === 0) return cell;
        return { ...cell, qty: pythonSum(matchingLines.map((line) => line.productQty)) };
      }),
    ),
  };
}

/** A purchase.order.line as get_report_matrixes reads it. */
export interface ReportOrderLine {
  readonly productTemplateId: number;
  /** is_configurable_product (product_template_id.has_configurable_attributes). */
  readonly isConfigurableProduct: boolean;
}

/**
 * get_report_matrixes (:138-154): one matrix per configurable template with
 * more than one order line, keeping only the rows with a non-zero quantity.
 * Odoo builds each matrix in the `show_template_name_in_grid` context; the
 * caller supplies it through getMatrix.
 */
export function buildReportMatrices(
  orderLines: readonly ReportOrderLine[],
  getMatrix: (productTemplateId: number) => TemplateMatrix,
): readonly TemplateMatrix[] {
  const templateIds: number[] = [];
  for (const line of orderLines) {
    if (line.isConfigurableProduct && !templateIds.includes(line.productTemplateId)) {
      templateIds.push(line.productTemplateId);
    }
  }

  const matrices: TemplateMatrix[] = [];
  for (const templateId of templateIds) {
    const templateLineCount = orderLines.filter(
      (line) => line.productTemplateId === templateId,
    ).length;
    if (templateLineCount <= 1) continue;
    const matrix = getMatrix(templateId);
    matrices.push({
      header: matrix.header,
      matrix: matrix.matrix.filter((row) =>
        row.slice(1).some((cell) => 'qty' in cell && cell.qty !== 0),
      ),
    });
  }
  return matrices;
}
