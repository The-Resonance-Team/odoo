export interface ProductReadOptions {
  /** Language for the translated product name, default en_US. */
  readonly language?: string;
  /**
   * The uom.group_uom feature flag. With multi-UoM disabled only the main unit
   * matters; with it enabled the main unit plus every packaging unit.
   */
  readonly multiUomEnabled?: boolean;
}

/** Read one product template by id. */
export interface ProductTemplateReadInput extends ProductReadOptions {
  readonly id: bigint;
  /**
   * Company record-rule scope. When set, only a template of that company or a
   * shared template (company_id NULL) is visible; anything else reads as not
   * found. The Odoo rule also matches parent companies (company_id parent_of),
   * which is not modelled.
   */
  readonly companyId?: bigint;
}

/** Read a page of product templates, ordered by id. */
export interface ProductTemplateListInput extends ProductReadOptions {
  readonly companyId?: bigint;
  /** Odoo active_test default: archived templates are skipped unless false. */
  readonly activeOnly?: boolean;
  readonly limit?: number;
  readonly offset?: number;
}

/**
 * Product template core fields with the addon-product computes applied:
 * volume and weight from the variants, the main/available UoM sets and the
 * default variant. Price engineering and tax relations are out of scope.
 */
export interface ProductTemplateReadResult {
  readonly id: bigint;
  readonly name: string | null;
  readonly defaultCode: string | null;
  readonly type: string;
  readonly companyId: bigint | null;
  readonly active: boolean | null;
  /** Exact DECIMAL text, never a JS number. */
  readonly listPrice: string | null;
  readonly currencyId: bigint | null;
  readonly categoryId: bigint | null;
  readonly mainUomId: bigint;
  readonly availableUomIds: readonly bigint[];
  readonly hasMultipleUoms: boolean;
  /** Active variants only, like product_variant_count. */
  readonly variantCount: number;
  readonly defaultVariantId: bigint | null;
  /** _compute_volume: active variants, archived retry, shared multi-variant value. */
  readonly volume: number;
  /** _compute_weight, same rules as volume. */
  readonly weight: number;
}

export interface ProductTemplatePage {
  readonly items: readonly ProductTemplateReadResult[];
  readonly total: number;
  readonly limit: number;
  readonly offset: number;
}
