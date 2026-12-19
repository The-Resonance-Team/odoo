// Pure ports of the pos_sale extensions on pos.config
// (odoo-old/addons/pos_sale/models/pos_config.py:7-96, pinned 67611077d3ee).
// `env.ref`, product creation and the xmlid update stay in the caller.

import { unique } from './types';

import type { Id, MaybeId } from './types';

export const DOWN_PAYMENT_PRODUCT_XMLID = 'pos_sale.default_downpayment_product';
export const DEFAULT_SOL_PRODUCT_XMLID = 'pos_sale.default_sol_product';

/** The product values `_init_column_default_products` creates (pos_config.py:40-96). */
export interface DefaultProductValues {
  readonly name: string;
  readonly availableInPos: false;
  readonly listPrice: 0;
  readonly type: 'service';
  /** Odoo writes `taxes_id: [Command.clear()]`: the caller clears the relation. */
  readonly taxIds: readonly never[];
  /** `product.product_category_services` or an empty category (False -> null). */
  readonly categoryId: MaybeId;
  /** `uom.product_uom_unit` or an empty UoM (False -> null). */
  readonly uomId: MaybeId;
  readonly purchaseOk: false;
}

export interface DefaultProductPlan {
  readonly products: readonly DefaultProductValues[];
  /** The xmlids to attach to the created products, in creation order. */
  readonly xmlids: readonly string[];
}

/**
 * `_init_column_default_products` (pos_config.py:40-96): when a default
 * down payment or default sale order line product is missing, create a
 * service product named `Down Payment (POS)` or `Default Product (POS)` with
 * no taxes, the services category, the unit UoM, zero list price and no POS or
 * purchase availability. `hasDownPaymentProduct`/`hasSolProduct` are
 * `env.ref(xmlid, raise_if_not_found=False)` resolved by the caller.
 */
export function planDefaultProducts(input: {
  readonly hasDownPaymentProduct: boolean;
  readonly hasSolProduct: boolean;
  readonly categoryId: MaybeId;
  readonly uomId: MaybeId;
}): DefaultProductPlan {
  const products: DefaultProductValues[] = [];
  const xmlids: string[] = [];
  const base = {
    availableInPos: false,
    listPrice: 0,
    type: 'service',
    taxIds: [],
    categoryId: input.categoryId,
    uomId: input.uomId,
    purchaseOk: false,
  } as const;
  if (!input.hasDownPaymentProduct) {
    products.push({ ...base, name: 'Down Payment (POS)' });
    xmlids.push(DOWN_PAYMENT_PRODUCT_XMLID);
  }
  if (!input.hasSolProduct) {
    products.push({ ...base, name: 'Default Product (POS)' });
    xmlids.push(DEFAULT_SOL_PRODUCT_XMLID);
  }
  return { products, xmlids };
}

/**
 * `_get_special_products` (pos_config.py:34-38): every config's down payment
 * and default product, unioned by record id.
 */
export function collectSpecialProductIds(
  configs: readonly {
    readonly downPaymentProductId: MaybeId;
    readonly defaultProductId: MaybeId;
  }[],
): Id[] {
  return unique(
    configs
      .flatMap((config) => [config.downPaymentProductId, config.defaultProductId])
      .filter((id): id is Id => id != null),
  );
}
