// Pure port of the Odoo 20 `sale_product_matrix` sale order matrix values
// (`models/sale_order.py`): filling the template matrix with the order line
// quantities and collecting the matrices printed on the order report. The
// template matrix itself is addon-product-matrix's; recordsets and context
// stay with the caller.
//
// Source: odoo-old/addons/sale_product_matrix/models/sale_order.py:135-191

import { pythonSum } from '@odoo/pkg-tax/python-sum';

import type { TemplateMatrix } from '@odoo/addon-product-matrix';
import type { ProductAddMode } from './product-add-mode';

/** `report_grids` default (`:14`). */
export const REPORT_GRIDS_DEFAULT = true;

/** The sale order line fields `_get_matrix` reads. */
export interface MatrixOrderLine {
  readonly id: number;
  /** `product_template_id.id`. */
  readonly productTemplateId: number;
  /** `product_template_attribute_value_ids.ids`, in recordset order. */
  readonly productTemplateAttributeValueIds: readonly number[];
  /** `product_no_variant_attribute_value_ids.ids`, in recordset order. */
  readonly noVariantAttributeValueIds: readonly number[];
  /** `product_uom_qty`. */
  readonly productUomQty: number;
  /** `combo_item_id`; an empty many2one is null. */
  readonly comboItemId: number | null;
}

/**
 * `has_ptavs` (`:143-149`): the sorted union of the line's no-variant and
 * template attribute value ids equals the sorted cell ids.
 */
export function matchesAttributeCombination(
  line: Pick<MatrixOrderLine, 'productTemplateAttributeValueIds' | 'noVariantAttributeValueIds'>,
  sortedAttributeValueIds: readonly number[],
): boolean {
  const combined = [...line.noVariantAttributeValueIds, ...line.productTemplateAttributeValueIds];
  combined.sort((left, right) => left - right);
  return (
    combined.length === sortedAttributeValueIds.length &&
    combined.every((id, index) => id === sortedAttributeValueIds[index])
  );
}

/**
 * `_get_matrix` (`:135-165`): for every matrix cell (the row header is the only
 * cell with a name), sum `product_uom_qty` of the template's order lines whose
 * attribute combination matches, unless a matching line is a combo item.
 */
export function fillMatrixQuantities(
  matrix: TemplateMatrix,
  orderLines: readonly MatrixOrderLine[],
  productTemplateId: number,
): TemplateMatrix {
  if (orderLines.length === 0) return matrix;
  const templateLines = orderLines.filter((line) => line.productTemplateId === productTemplateId);
  return {
    header: matrix.header,
    matrix: matrix.matrix.map((row) =>
      row.map((cell) => {
        if ('name' in cell) return cell;
        const matching = templateLines.filter((line) =>
          matchesAttributeCombination(line, cell.ptavIds),
        );
        // Odoo reads `line.combo_item_id` on the matching recordset: with one
        // line this is the same test; several lines would raise there.
        if (matching.length === 0 || matching.some((line) => line.comboItemId != null)) {
          return cell;
        }
        return { ...cell, qty: pythonSum(matching.map((line) => line.productUomQty)) };
      }),
    ),
  };
}

/** The sale order line fields `get_report_matrixes` reads. */
export interface ReportMatrixOrderLine extends MatrixOrderLine {
  /** `is_configurable_product`. */
  readonly isConfigurableProduct: boolean;
  /** `product_add_mode`, related to the template. */
  readonly productAddMode: ProductAddMode;
}

/** The context `get_report_matrixes` forces when it builds each matrix (`:175`). */
export interface ReportMatrixOptions {
  readonly showTemplateNameInGrid: true;
  readonly displayExtraPrice: true;
}

export interface ReportMatricesInput {
  /** `report_grids`; defaults to its field default. */
  readonly reportGrids?: boolean;
  /** `self.order_line`, in record order. */
  readonly orderLines: readonly ReportMatrixOrderLine[];
  /**
   * `product_template._get_template_matrix(...)` with `company_id`,
   * `currency_id` and `display_extra_price=True`; the caller resolves the
   * template record and the currency conversion.
   */
  readonly getTemplateMatrix: (templateId: number, options: ReportMatrixOptions) => TemplateMatrix;
}

/** `get_report_matrixes` (`:167-191`): one matrix per grid-configured template used by more than one line. */
export function planReportMatrices(input: ReportMatricesInput): readonly TemplateMatrix[] {
  if (!(input.reportGrids ?? REPORT_GRIDS_DEFAULT)) return [];

  // self.order_line.filtered('is_configurable_product').product_template_id
  //   .filtered(lambda ptmpl: ptmpl.product_add_mode == 'matrix')
  // A recordset union keeps the first occurrence order and removes duplicates.
  const templateIds: number[] = [];
  for (const line of input.orderLines) {
    if (!line.isConfigurableProduct || line.productAddMode !== 'matrix') continue;
    if (!templateIds.includes(line.productTemplateId)) templateIds.push(line.productTemplateId);
  }

  const matrices: TemplateMatrix[] = [];
  for (const templateId of templateIds) {
    const templateLines = input.orderLines.filter((line) => line.productTemplateId === templateId);
    if (templateLines.length <= 1) continue;
    const matrix = fillMatrixQuantities(
      input.getTemplateMatrix(templateId, {
        showTemplateNameInGrid: true,
        displayExtraPrice: true,
      }),
      input.orderLines,
      templateId,
    );
    matrices.push({
      header: matrix.header,
      matrix: matrix.matrix.filter((row) =>
        row.slice(1).some((cell) => 'qty' in cell && cell.qty !== 0),
      ),
    });
  }
  return matrices;
}
