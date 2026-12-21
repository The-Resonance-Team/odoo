// Attribute line display grouping and attribute value helpers.
// Odoo 20 sources:
// odoo-old/addons/website_sale/models/product_template_attribute_line.py:11-59
// odoo-old/addons/website_sale/models/product_template_attribute_value.py:11-50
// odoo-old/addons/website_sale/const.py (DIRECT_MAPPED_ATTRIBUTE_IDENTIFIERS)

/** One `product.template.attribute.line` row. */
export interface AttributeLineFacts {
  readonly id: number;
  readonly attributeId: number;
  readonly valueIds: readonly number[];
  readonly valueIsCustom: readonly boolean[];
}

/** One `product.attribute` row. */
export interface AttributeFacts {
  readonly id: number;
  readonly categoryId?: number | false | null;
  readonly sequence: number;
}

/** One `product.attribute.category` row. */
export interface AttributeCategoryFacts {
  readonly id: number;
  readonly sequence: number;
}

/** Attribute id with the lines grouped under it. */
export interface AttributeLineGroup {
  readonly attributeId: number;
  readonly lineIds: number[];
}

/** Category id (null for uncategorized) with its grouped lines. */
export interface AttributeCategoryGroup {
  readonly categoryId: number | null;
  readonly lineIds: number[];
}

function isSingleCustomLine(line: AttributeLineFacts): boolean {
  return line.valueIds.length === 1 && Boolean(line.valueIsCustom[0]);
}

/**
 * `_prepare_single_value_for_display` (product_template_attribute_line.py:13-31):
 * single-value lines without custom values, grouped by attribute in the order
 * the attributes first appear on `self`.
 */
export function prepareSingleValueForDisplay(
  lines: readonly AttributeLineFacts[],
): AttributeLineGroup[] {
  const singleLines = lines.filter((line) => line.valueIds.length === 1 && !line.valueIsCustom[0]);
  const groups: AttributeLineGroup[] = [];
  for (const line of singleLines) {
    const group = groups.find((candidate) => candidate.attributeId === line.attributeId);
    if (group) group.lineIds.push(line.id);
    else groups.push({ attributeId: line.attributeId, lineIds: [line.id] });
  }
  return groups;
}

/**
 * `_prepare_categories_for_display` (product_template_attribute_line.py:33-59):
 * drop single-value custom lines, order the categories of the remaining
 * attributes by their model order, and append the uncategorized group last.
 */
export function prepareCategoriesForDisplay(
  lines: readonly AttributeLineFacts[],
  attributes: readonly AttributeFacts[],
  categories: readonly AttributeCategoryFacts[],
): AttributeCategoryGroup[] {
  const filtered = lines.filter((line) => !isSingleCustomLine(line));
  const attributeById = new Map(attributes.map((attribute) => [attribute.id, attribute]));
  const usedAttributes = [
    ...new Map(
      filtered
        .map((line) => attributeById.get(line.attributeId))
        .filter((attribute): attribute is AttributeFacts => Boolean(attribute))
        .map((attribute) => [attribute.id, attribute]),
    ).values(),
  ];
  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const usedCategoryIds = [
    ...new Set(
      usedAttributes
        .map((attribute) => attribute.categoryId)
        .filter((id): id is number => Boolean(id)),
    ),
  ].sort((a, b) => {
    const left = categoryById.get(a) ?? { id: a, sequence: 0 };
    const right = categoryById.get(b) ?? { id: b, sequence: 0 };
    return left.sequence - right.sequence || left.id - right.id;
  });

  const groups: AttributeCategoryGroup[] = usedCategoryIds.map((categoryId) => ({
    categoryId,
    lineIds: [],
  }));
  if (usedAttributes.some((attribute) => !attribute.categoryId)) {
    groups.push({ categoryId: null, lineIds: [] });
  }

  for (const line of filtered) {
    const categoryId = attributeById.get(line.attributeId)?.categoryId || null;
    const group = groups.find((candidate) => candidate.categoryId === categoryId);
    if (group) group.lineIds.push(line.id);
  }
  return groups;
}

/** External identifiers mapped to named fields in feeds and tracking (const.py). */
export const DIRECT_MAPPED_ATTRIBUTE_IDENTIFIERS: ReadonlySet<string> = new Set([
  'color',
  'size',
  'material',
  'brand',
  'pattern',
]);

/** One attribute value with its attribute's external identifier. */
export interface AttributeValueFacts {
  readonly externalIdentifier?: string | false | null;
  readonly name: string;
}

/**
 * `_split_standard_from_custom_attributes`
 * (product_template_attribute_value.py:22-50): known identifiers (lowercased)
 * become direct fields, other identified ones go to `others` under their
 * original identifier, and values without an identifier are dropped.
 */
export function splitStandardFromCustomAttributes(
  values: readonly AttributeValueFacts[],
  directIdentifiers: ReadonlySet<string> = DIRECT_MAPPED_ATTRIBUTE_IDENTIFIERS,
): { readonly direct: Record<string, string>; readonly others: Record<string, string> } {
  const direct: Record<string, string> = {};
  const others: Record<string, string> = {};
  for (const value of values) {
    const externalIdentifier = value.externalIdentifier;
    const normalized = externalIdentifier && externalIdentifier.toLowerCase();
    if (normalized && directIdentifiers.has(normalized)) direct[normalized] = value.name;
    else if (externalIdentifier) others[externalIdentifier] = value.name;
  }
  return { direct, others };
}

export interface AttributeExtraPriceInput {
  readonly showPriceExtra: boolean;
  readonly priceExtra: number;
  /** Currency of the price extra (the attribute value's). */
  readonly valueCurrencyId: number;
  /** Currency of the product template. */
  readonly templateCurrencyId: number;
  /** Currency the price is requested in (the website's). */
  readonly targetCurrencyId: number;
  readonly convert: (amount: number, fromCurrencyId: number, toCurrencyId: number) => number;
  readonly applyTaxes: (amount: number) => number;
}

/**
 * `_get_extra_price` (product_template_attribute_value.py:11-20): zero unless
 * the extra is shown and set, converted to the requested currency when it
 * differs from the template's, then taxed.
 */
export function computeAttributeValueExtraPrice(input: AttributeExtraPriceInput): number {
  if (!input.showPriceExtra) return 0;
  if (!input.priceExtra) return 0;

  let price = input.priceExtra;
  if (input.targetCurrencyId !== input.templateCurrencyId) {
    price = input.convert(price, input.valueCurrencyId, input.targetCurrencyId);
  }
  return input.applyTaxes(price);
}
