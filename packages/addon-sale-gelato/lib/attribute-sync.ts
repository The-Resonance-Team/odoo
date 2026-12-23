// Pure port of product.template._create_attributes_from_gelato_info
// (odoo-old/addons/sale_gelato/models/product_template.py:96-171).
// The ORM create/link/unlink commands are returned as a plan; nothing is
// written. State arrays are expected in ORM order (attributes by
// sequence,id; values by attribute_id,sequence,id; lines by
// sequence,attribute_id,id).

export interface GelatoAttribute {
  readonly id: number;
  readonly name: string;
  readonly createVariant: string;
}

export interface GelatoAttributeValue {
  readonly id: number;
  readonly name: string;
  readonly attributeId: number;
  /** PAV sequence; defaults to Odoo's 10. */
  readonly sequence?: number;
}

export interface GelatoAttributeLine {
  readonly id: number;
  readonly attributeId: number;
  readonly valueIds: readonly number[];
  /** PTAL sequence; defaults to Odoo's 10. */
  readonly sequence?: number;
}

export interface GelatoAttributeState {
  readonly attributes: readonly GelatoAttribute[];
  readonly values: readonly GelatoAttributeValue[];
  readonly attributeLines: readonly GelatoAttributeLine[];
}

export interface GelatoVariantOption {
  readonly name: string;
  readonly value: string;
}

export interface GelatoVariantInfo {
  readonly productUid: string;
  readonly variantOptions: readonly GelatoVariantOption[];
}

export interface GelatoTemplateInfo {
  readonly variants: readonly GelatoVariantInfo[];
}

/** A variant already in the database: its PAV ids and Gelato UID, if any. */
export interface GelatoExistingVariant {
  readonly valueIds: readonly number[];
  readonly productUid: string | null;
}

export interface GelatoVariantUid {
  readonly valueIds: readonly number[];
  readonly productUid: string;
  /** Whether a variant with exactly these values exists among the final combinations. */
  readonly matched: boolean;
}

export interface GelatoAttributeSyncInput {
  readonly templateInfo: GelatoTemplateInfo;
  readonly state: GelatoAttributeState;
  /** Existing variants; defaults to none. Needed to keep variants that already carry a UID. */
  readonly existingVariants?: readonly GelatoExistingVariant[];
}

export interface GelatoAttributeSyncResult {
  /** Set on the template when Gelato returned a single variant. */
  readonly templateProductUid: string | null;
  readonly state: GelatoAttributeState;
  readonly createdAttributeIds: readonly number[];
  readonly createdValueIds: readonly number[];
  readonly createdAttributeLineIds: readonly number[];
  readonly variantUids: readonly GelatoVariantUid[];
  readonly removedValueIds: readonly number[];
  /** Combinations kept after the incompatible-variant unlink, in combination order. */
  readonly keptVariantCombinations: readonly (readonly number[])[];
  readonly removedVariantCombinations: readonly (readonly number[])[];
}

interface MutableAttributeLine {
  id: number;
  attributeId: number;
  valueIds: number[];
  sequence: number;
}

function sameIdSet(left: readonly number[], right: readonly number[]): boolean {
  if (left.length !== right.length) return false;
  const rightIds = new Set(right);
  return left.every((id) => rightIds.has(id));
}

/** itertools.product over the values of each attribute line, first line slowest. */
function variantCombinations(
  lines: readonly { readonly valueIds: readonly number[] }[],
): number[][] {
  let combinations: number[][] = [[]];
  for (const line of lines) {
    const next: number[][] = [];
    for (const combination of combinations) {
      for (const valueId of line.valueIds) next.push([...combination, valueId]);
    }
    combinations = next;
  }
  return combinations;
}

/**
 * `_create_attributes_from_gelato_info` (product_template.py:96-171): the
 * attributes, values and attribute lines Gelato's template info implies, the
 * variant UIDs, the values removed in Gelato and the variants Odoo would
 * unlink because they have no Gelato UID.
 */
export function syncGelatoTemplateAttributes(
  input: GelatoAttributeSyncInput,
): GelatoAttributeSyncResult {
  const variants = input.templateInfo.variants;
  const firstVariant = variants[0];
  if (!firstVariant) throw new RangeError('template_info["variants"] is empty');
  const existingVariants = input.existingVariants ?? [];
  if (variants.length === 1) {
    // A template without attributes: only the product UID is set.
    return {
      templateProductUid: firstVariant.productUid,
      state: input.state,
      createdAttributeIds: [],
      createdValueIds: [],
      createdAttributeLineIds: [],
      variantUids: [],
      removedValueIds: [],
      keptVariantCombinations: variantCombinations(input.state.attributeLines),
      removedVariantCombinations: [],
    };
  }

  const attributes = input.state.attributes.map((attribute) => ({ ...attribute }));
  const values = input.state.values.map((value) => ({ ...value }));
  const attributeLines: MutableAttributeLine[] = input.state.attributeLines.map((line) => ({
    id: line.id,
    attributeId: line.attributeId,
    valueIds: [...line.valueIds],
    sequence: line.sequence ?? 10,
  }));
  // Placeholder ids for created records, after every existing id.
  let nextId =
    Math.max(
      0,
      ...attributes.map((attribute) => attribute.id),
      ...values.map((value) => value.id),
      ...attributeLines.map((line) => line.id),
    ) + 1;
  const createdAttributeIds: number[] = [];
  const createdValueIds: number[] = [];
  const createdAttributeLineIds: number[] = [];
  const allExistingPavIds = new Set<number>();
  const assignedVariants: { valueIds: number[]; productUid: string }[] = [];

  for (const variantData of variants) {
    const currentVariantPavIds: number[] = [];
    for (const optionData of variantData.variantOptions) {
      let attribute = attributes.find(
        (candidate) => candidate.name === optionData.name && candidate.createVariant === 'always',
      );
      if (!attribute) {
        attribute = { id: nextId++, name: optionData.name, createVariant: 'always' };
        attributes.push(attribute);
        createdAttributeIds.push(attribute.id);
      }

      let attributeValue = values.find(
        (candidate) =>
          candidate.name === optionData.value && candidate.attributeId === attribute.id,
      );
      if (!attributeValue) {
        attributeValue = { id: nextId++, name: optionData.value, attributeId: attribute.id };
        values.push(attributeValue);
        createdValueIds.push(attributeValue.id);
      }
      if (!currentVariantPavIds.includes(attributeValue.id)) {
        currentVariantPavIds.push(attributeValue.id); // recordset union
      }

      let ptal = attributeLines.find((line) => line.attributeId === attribute.id);
      if (!ptal) {
        ptal = {
          id: nextId++,
          attributeId: attribute.id,
          valueIds: [attributeValue.id],
          sequence: 10,
        };
        attributeLines.push(ptal);
        createdAttributeLineIds.push(ptal.id);
      } else if (!ptal.valueIds.includes(attributeValue.id)) {
        ptal.valueIds.push(attributeValue.id); // Command.link
      }
    }
    for (const valueId of currentVariantPavIds) allExistingPavIds.add(valueId);
    assignedVariants.push({ valueIds: currentVariantPavIds, productUid: variantData.productUid });
  }

  // The field read order: PTAL by sequence, attribute_id, id; PAV by
  // attribute_id, sequence, id (one attribute per line, so sequence then id).
  const valueSequences = new Map(values.map((value) => [value.id, value.sequence ?? 10]));
  attributeLines.sort(
    (left, right) =>
      left.sequence - right.sequence || left.attributeId - right.attributeId || left.id - right.id,
  );
  for (const line of attributeLines) {
    line.valueIds.sort(
      (left, right) =>
        (valueSequences.get(left) ?? 10) - (valueSequences.get(right) ?? 10) || left - right,
    );
  }

  const lineValueIds = [...new Set(attributeLines.flatMap((line) => line.valueIds))];
  const removedValueIds = lineValueIds.filter((valueId) => !allExistingPavIds.has(valueId));
  const removedValueIdSet = new Set(removedValueIds);
  for (const line of attributeLines) {
    line.valueIds = line.valueIds.filter((valueId) => !removedValueIdSet.has(valueId));
  }

  const combinations = variantCombinations(attributeLines);
  const variantUids: GelatoVariantUid[] = assignedVariants.map((variant) => ({
    ...variant,
    matched: combinations.some((combination) => sameIdSet(variant.valueIds, combination)),
  }));
  const keptVariantCombinations = combinations.filter(
    (combination) =>
      variantUids.some((variant) => variant.matched && sameIdSet(variant.valueIds, combination)) ||
      existingVariants.some(
        (variant) => Boolean(variant.productUid) && sameIdSet(variant.valueIds, combination),
      ),
  );
  const kept = new Set(keptVariantCombinations);
  const removedVariantCombinations = combinations.filter((combination) => !kept.has(combination));

  return {
    templateProductUid: null,
    state: { attributes, values, attributeLines },
    createdAttributeIds,
    createdValueIds,
    createdAttributeLineIds,
    variantUids,
    removedValueIds,
    keptVariantCombinations,
    removedVariantCombinations,
  };
}
