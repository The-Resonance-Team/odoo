// Pure ports of the product retrieval extension of Odoo 20.
// Source: odoo-old/addons/sale_edi_ubl/models/product_product.py
//   _get_product_domain_search_order                  :12-30
//   _import_retrieve_product_from_variant_default_code :33-35
//   _import_retrieve_product_from_variant_barcode      :38-40
//   _get_retrieval_product_search_plan                 :42-48
//
// The product search, the domain evaluation and the ORM stay with the caller.

/** A domain leaf as plain data: field, operator, value. */
export type ProductDomain = readonly [field: string, operator: string, value: string];

/** One entry of the product search order: a priority and its domain. */
export type ProductSearchOrderEntry = readonly [priority: number, domain: ProductDomain];

export interface VariantSearchValues {
  readonly variantDefaultCode?: string | null;
  readonly variantBarcode?: string | null;
}

// bisect.insort is insort_right: the entry lands after equal priorities.
function insortByPriority(
  entries: readonly ProductSearchOrderEntry[],
  entry: ProductSearchOrderEntry,
): ProductSearchOrderEntry[] {
  const result = [...entries];
  let low = 0;
  let high = result.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (result[middle][0] <= entry[0]) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  result.splice(low, 0, entry);
  return result;
}

/**
 * _get_product_domain_search_order (:12-30): the base order plus the variant
 * default code at priority 12 and the variant barcode at priority 14. The
 * base entries are the caller's (the product/account search order).
 */
export function getProductDomainSearchOrder(
  baseDomains: readonly ProductSearchOrderEntry[],
  vals: VariantSearchValues,
): ProductSearchOrderEntry[] {
  let domains = [...baseDomains];
  if (vals.variantDefaultCode) {
    domains = insortByPriority(domains, [12, ['default_code', '=', vals.variantDefaultCode]]);
  }
  if (vals.variantBarcode) {
    domains = insortByPriority(domains, [14, ['barcode', '=', vals.variantBarcode]]);
  }
  return domains;
}

export interface ProductRetrievalCriterion {
  readonly domain: readonly ProductDomain[];
}

export interface ProductRetrievalCriteria {
  readonly criteria: readonly ProductRetrievalCriterion[];
}

/** _import_retrieve_product_from_variant_default_code (:33-35). */
export function importRetrieveProductFromVariantDefaultCode(
  productValues: VariantSearchValues,
): ProductRetrievalCriteria | undefined {
  const variantDefaultCode = productValues.variantDefaultCode;
  if (!variantDefaultCode) {
    return undefined;
  }
  return { criteria: [{ domain: [['default_code', '=', variantDefaultCode]] }] };
}

/** _import_retrieve_product_from_variant_barcode (:38-40). */
export function importRetrieveProductFromVariantBarcode(
  productValues: VariantSearchValues,
): ProductRetrievalCriteria | undefined {
  const variantBarcode = productValues.variantBarcode;
  if (!variantBarcode) {
    return undefined;
  }
  return { criteria: [{ domain: [['barcode', '=', variantBarcode]] }] };
}

/**
 * One step of the product search plan. Odoo stores the bound retrieval
 * method; the port names the criterion instead.
 */
export interface ProductSearchStep {
  readonly priority: number;
  readonly criterion: string;
}

/** The steps this addon appends (product_product.py:42-48). */
export const VARIANT_PRODUCT_SEARCH_STEPS: readonly ProductSearchStep[] = [
  { priority: 12, criterion: 'variant_default_code' },
  { priority: 14, criterion: 'variant_barcode' },
];

/** _get_retrieval_product_search_plan (:42-48): the base plan plus both variant steps. */
export function getRetrievalProductSearchPlan(
  basePlan: readonly ProductSearchStep[],
): ProductSearchStep[] {
  return [...basePlan, ...VARIANT_PRODUCT_SEARCH_STEPS];
}
