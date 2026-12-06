// Pure port of the Odoo 20 product.template <-> product.product field
// propagation. Recordsets, context, cache and field assignment stay in the
// caller; these functions only decide the value.
//
// Sources:
//   odoo-old/addons/product/models/product_template.py:330-332,427-483,542-553,634-636
//   odoo-old/addons/product/models/product_product.py:218-238

import { isFalsy } from './python-value';

export interface VariantId {
  /** Canonical product.product id. */
  readonly id: bigint;
}

export interface VariantValue<T> extends VariantId {
  /** Odoo field value, already normalised (False as null/0 depending on the field). */
  readonly value: T;
}

/**
 * `product_variant_id = product_variant_ids[:1].id` (_compute_product_variant_id).
 * Source: product_template.py:330-332. null is Odoo False for an empty recordset.
 */
export function computeProductVariantId(variantIds: readonly bigint[]): bigint | null {
  return variantIds.length > 0 ? variantIds[0] : null;
}

/** `product_variant_count = len(product_variant_ids)`. Source: product_template.py:634-636. */
export function computeProductVariantCount(variantIds: readonly bigint[]): number {
  return variantIds.length;
}

export interface VariantFieldInput<T> {
  /** Active variants, i.e. product_variant_ids under active_test. */
  readonly variants: readonly VariantValue<T>[];
  /** Variants filtered out by active_test, read only on the retry below. */
  readonly archivedVariants?: readonly VariantValue<T>[];
  /** Odoo context `active_test`; true when omitted. */
  readonly activeTest?: boolean;
  /** Odoo `multi_variant`: keep a value only when every variant agrees. */
  readonly multiVariant?: boolean;
  /** Odoo `default`: value when no single shared value exists. */
  readonly defaultValue: T;
}

/**
 * _compute_template_field_from_variant_field.
 * Source: product_template.py:427-456.
 *
 * One active variant wins. With none, Odoo retries with active_test=False.
 * Then, if multi_variant, a value shared by all variants wins; otherwise the
 * default is used.
 */
export function computeTemplateFieldFromVariantField<T>(input: VariantFieldInput<T>): T {
  const activeTest = input.activeTest ?? true;
  if (input.variants.length === 1) return input.variants[0].value;
  if (input.variants.length === 0 && activeTest) {
    // Odoo recurses on template.with_context(active_test=False).
    return computeTemplateFieldFromVariantField({
      ...input,
      variants: [...input.variants, ...(input.archivedVariants ?? [])],
      activeTest: false,
    });
  }
  if (input.multiVariant) {
    const values = input.variants.map((variant) => variant.value);
    if (distinctCount(values) === 1) return values[0];
  }
  return input.defaultValue;
}

// Python `len(set(values)) == 1`: set membership uses ==, so two NaNs are
// distinct while 0 and -0 are equal.
function distinctCount<T>(values: readonly T[]): number {
  const distinct: T[] = [];
  for (const value of values) {
    if (!distinct.some((seen) => seen === value)) distinct.push(value);
  }
  return distinct.length;
}

export interface SetVariantFieldInput<T> {
  readonly templateValue: T;
  readonly variants: readonly VariantId[];
  /** Variants filtered out by active_test, read only when there is no active one. */
  readonly archivedVariants?: readonly VariantId[];
  /** Odoo `update_all_variants`. */
  readonly updateAllVariants?: boolean;
}

export interface VariantAssignment<T> {
  readonly id: bigint;
  readonly value: T;
}

/**
 * _set_product_variant_field: which variants receive the template value.
 * Source: product_template.py:458-473. Odoo writes to every active variant of
 * a single-variant template, or to all of them with update_all_variants; with
 * no active variant it writes the archived ones the same way.
 */
export function setProductVariantField<T>(input: SetVariantFieldInput<T>): VariantAssignment<T>[] {
  const count = input.variants.length;
  if (count === 1 || (input.updateAllVariants && count > 1)) {
    return input.variants.map((variant) => ({ id: variant.id, value: input.templateValue }));
  }
  if (count === 0) {
    const archived = input.archivedVariants ?? [];
    if (archived.length === 1 || (input.updateAllVariants && archived.length > 1)) {
      return archived.map((variant) => ({ id: variant.id, value: input.templateValue }));
    }
  }
  return [];
}

export interface VariantValues<T> {
  readonly variants: readonly VariantValue<T>[];
  readonly archivedVariants?: readonly VariantValue<T>[];
  readonly activeTest?: boolean;
}

export interface SetVariantValuesInput {
  readonly templateValue: number;
  readonly variants: readonly VariantId[];
  readonly archivedVariants?: readonly VariantId[];
}

/** _compute_volume('volume', multi_variant=True). Source: product_template.py:542-544. */
export function computeVolume(input: VariantValues<number>): number {
  return computeTemplateFieldFromVariantField({
    ...input,
    multiVariant: true,
    defaultValue: 0,
  });
}

/** _set_volume: _set_product_variant_field('volume', update_all_variants=True). Source: product_template.py:545-546. */
export function setVolume(input: SetVariantValuesInput): VariantAssignment<number>[] {
  return setProductVariantField({ ...input, updateAllVariants: true });
}

/** _compute_weight('weight', multi_variant=True). Source: product_template.py:549-551. */
export function computeWeight(input: VariantValues<number>): number {
  return computeTemplateFieldFromVariantField({
    ...input,
    multiVariant: true,
    defaultValue: 0,
  });
}

/** _set_weight: _set_product_variant_field('weight', update_all_variants=True). Source: product_template.py:552-553. */
export function setWeight(input: SetVariantValuesInput): VariantAssignment<number>[] {
  return setProductVariantField({ ...input, updateAllVariants: true });
}

/** _compute_standard_price. Source: product_template.py:477-480. */
export function computeStandardPrice(input: VariantValues<number>): number {
  return computeTemplateFieldFromVariantField({ ...input, defaultValue: 0 });
}

/** _set_standard_price. Source: product_template.py:482-483. */
export function setStandardPrice(input: SetVariantValuesInput): VariantAssignment<number>[] {
  return setProductVariantField(input);
}

export interface VariantTemplateWriteInput<T> {
  /** New value of the variant field. */
  readonly value: T;
  /** Value the variant currently holds. */
  readonly currentVariantValue: T;
  /** Value the template currently holds. */
  readonly templateValue: T;
  /** Active variants of the variant's template (Odoo search_count). */
  readonly activeVariantCount: number;
}

export interface VariantTemplateWrite<T> {
  /** Value written to the variant; null is Odoo False. */
  readonly variant: T | null;
  /** Present when the template is written too. */
  readonly template?: T;
}

/**
 * _set_template_field on product.product: a variant write may move to the
 * template. Source: product_product.py:218-238. The three conditions are
 * Odoo's: removing an already absent value, adding a value the template does
 * not have, or a single active variant.
 */
export function setTemplateFieldFromVariant<T>(
  input: VariantTemplateWriteInput<T>,
): VariantTemplateWrite<T> {
  if (
    (isFalsy(input.value) && isFalsy(input.currentVariantValue)) ||
    (!isFalsy(input.value) && isFalsy(input.templateValue)) ||
    input.activeVariantCount <= 1
  ) {
    return { variant: null, template: input.value };
  }
  return { variant: input.value };
}
