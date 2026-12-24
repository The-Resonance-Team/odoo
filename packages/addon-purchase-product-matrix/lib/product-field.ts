// Pure decisions of the purchase order line product field widget
// (static/src/js/purchase_product_field.js). The ORM call, the record update,
// the matrix configurator dialog and the field registry stay with the caller.
//
// Sources:
//   odoo-old/addons/purchase_product_matrix/static/src/js/purchase_product_field.js:18-61

/** product.template.get_single_product_variant() result. */
export interface SingleVariantResult {
  readonly productId: number | null;
  readonly productName: string;
}

export interface ProductTemplateUpdateInput {
  /** record.isInEdition. */
  readonly isInEdition: boolean;
  /** this.currentValue?.id before the effect. */
  readonly currentProductId: number | null;
  /** record.data[field]?.id. */
  readonly fieldProductId: number | null;
  /** record.data.product_id, null when empty. */
  readonly lineProductId: number | null;
  /** The orm.call result; null is Odoo false. */
  readonly singleVariant: SingleVariantResult | null;
}

export type MatrixFieldPlan =
  | { readonly type: 'none' }
  | { readonly type: 'updateProduct'; readonly productId: number; readonly productName: string }
  | { readonly type: 'openMatrix'; readonly editable: boolean };

/**
 * The setup effect (:18-30) with _onProductTemplateUpdate (:41-55): when the
 * field changed in an edited line, a single-variant template updates the line
 * product, otherwise the matrix opens non-editable.
 */
export function planProductTemplateUpdate(input: ProductTemplateUpdateInput): MatrixFieldPlan {
  if (!input.isInEdition || input.fieldProductId === null) return { type: 'none' };
  if (input.currentProductId !== null && input.currentProductId === input.fieldProductId) {
    return { type: 'none' };
  }
  // `if (result && result.product_id)`: an Odoo false is a null product id.
  const productId = input.singleVariant?.productId;
  if (productId) {
    if (input.lineProductId !== productId) {
      return {
        type: 'updateProduct',
        productId,
        productName: input.singleVariant?.productName ?? '',
      };
    }
    return { type: 'none' };
  }
  return { type: 'openMatrix', editable: false };
}

/** onEditConfiguration (:57-61): the edit button opens the matrix when configurable. */
export function planEditConfiguration(isConfigurableTemplate: boolean): MatrixFieldPlan {
  return isConfigurableTemplate ? { type: 'openMatrix', editable: true } : { type: 'none' };
}

/** The template button condition: `!readonly and isConfigurableTemplate`. */
export function shouldShowConfigurationButton(
  readonly: boolean,
  isConfigurableTemplate: boolean,
): boolean {
  return !readonly && isConfigurableTemplate;
}
