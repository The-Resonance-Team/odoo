// sale.order.template.line description computes (odoo-old/addons/
// sale_management/models/sale_order_template_line.py):
//   _compute_name                 :169-174
//   _get_default_description      :176-188
//   _get_sale_order_line_multiline_description_variants :190-216
//   _compute_label                :305-318
//   _inverse_label                :320-325
//
// The ORM reads stay in the caller: products and attribute values arrive as
// plain ids and names.

export interface DefaultDescriptionInput {
  /** product_id.description_sale; null is empty. */
  readonly productDescriptionSale: string | null;
  /** _get_sale_order_line_multiline_description_variants() result; null is empty. */
  readonly variantDescription: string | null;
}

/**
 * _get_default_description: the sale description plus the variant description,
 * with one leading newline removed (Python's removeprefix).
 */
export function computeDefaultDescription(input: DefaultDescriptionInput): string {
  const description = (input.productDescriptionSale ?? '') + (input.variantDescription ?? '');
  return description.startsWith('\n') ? description.slice(1) : description;
}

export interface TemplateLineNameInput {
  readonly productId: bigint | null;
  /** line.name before the compute. */
  readonly currentName: string;
  /** _get_default_description(). */
  readonly defaultDescription: string;
}

/** _compute_name: a product line gets the default description, a productless line keeps its name. */
export function computeTemplateLineName(input: TemplateLineNameInput): string {
  return input.productId === null ? input.currentName : input.defaultDescription;
}

export interface NoVariantAttributeValue {
  /** product.template.attribute.value id (origin). */
  readonly id: bigint;
  /** ptav.name, used inside a multi-value line. */
  readonly name: string;
  /** ptav.display_name, used for single values. */
  readonly displayName: string;
  readonly displayType: string | false | null;
  /** attribute_line_id.value_count. */
  readonly attributeLineValueCount: number;
  readonly attributeId: bigint | null;
  readonly attributeName: string;
}

export interface CustomAttributeValue {
  /** custom_product_template_attribute_value_id. */
  readonly ptavId: bigint | null;
  /** product.attribute.custom.value display_name. */
  readonly displayName: string;
}

export interface MultilineVariantsInput {
  /** product_no_variant_attribute_value_ids._origin. */
  readonly noVariantValues: readonly NoVariantAttributeValue[];
  /** product_custom_attribute_value_ids, in the recordset's (sorted) order. */
  readonly customValues: readonly CustomAttributeValue[];
}

/**
 * _get_sale_order_line_multiline_description_variants: the no-variant values
 * with a multi display or several values per attribute line, multi values
 * grouped per attribute as "Attribute: a, b", then the custom values, each
 * line prefixed by a newline. An empty result stays "". Translation is not
 * ported (English format); the recordset sorting is the caller's order.
 */
export function computeMultilineVariants(input: MultilineVariantsInput): string {
  const noVariantValues = input.noVariantValues.filter(
    (value) => value.displayType === 'multi' || value.attributeLineValueCount > 1,
  );
  if (input.customValues.length === 0 && noVariantValues.length === 0) return '';

  const customPtavIds = new Set<bigint>();
  for (const value of input.customValues) {
    if (value.ptavId !== null) customPtavIds.add(value.ptavId);
  }

  const lines: string[] = [];
  const multiByAttribute = new Map<bigint | null, NoVariantAttributeValue[]>();
  for (const value of noVariantValues) {
    if (value.displayType === 'multi') {
      const group = multiByAttribute.get(value.attributeId);
      if (group === undefined) multiByAttribute.set(value.attributeId, [value]);
      else group.push(value);
    } else if (!customPtavIds.has(value.id)) {
      lines.push(value.displayName);
    }
  }
  for (const values of multiByAttribute.values()) {
    lines.push(
      `${values[0]?.attributeName ?? ''}: ${values.map((value) => value.name).join(', ')}`,
    );
  }
  for (const value of input.customValues) {
    lines.push(value.displayName);
  }
  return '\n' + lines.join('\n');
}

export interface LabelInput {
  readonly productId: bigint | null;
  readonly name: string;
  readonly productDisplayName: string;
}

/**
 * _compute_label: without a product the name is the label; with one it is the
 * product display name, prefixed by the name unless the first name line is
 * already the product name. splitlines() is modelled as a split on newlines.
 */
export function computeTemplateLineLabel(input: LabelInput): string {
  if (input.productId === null) return input.name;
  if (!input.name) return input.productDisplayName;
  const firstLine = input.name.split(/\r?\n/)[0] ?? '';
  if (firstLine === input.productDisplayName) return input.name;
  return `${input.productDisplayName}\n${input.name}`;
}

export interface InverseLabelInput {
  readonly productId: bigint | null;
  readonly label: string;
  readonly productDisplayName: string;
}

/**
 * _inverse_label: a product line strips the product display name then one
 * newline from the label; a productless line takes the label as name.
 */
export function inverseTemplateLineLabel(input: InverseLabelInput): string {
  if (input.productId === null || !input.label) return input.label;
  let name = input.label;
  if (name.startsWith(input.productDisplayName)) {
    name = name.slice(input.productDisplayName.length);
  }
  if (name.startsWith('\n')) name = name.slice(1);
  return name;
}
