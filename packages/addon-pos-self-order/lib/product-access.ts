// Pure product/product.template/product.tag/pos.category access, sorting,
// availability visibility and metadata-collection decisions.
// Sources: odoo-old/addons/pos_self_order/models/product_template.py:8-104;
// product_product.py:10-32; product_tag.py:8-15; pos_category.py:10-13.

export interface SelfOrderSortProduct {
  readonly id: number;
  readonly name: string;
  readonly isFavorite: boolean;
  readonly posSequence: number;
}

/** `_load_pos_self_data_read` sorting: favorite desc, pos_sequence, name. */
export function sortSelfOrderProducts<T extends SelfOrderSortProduct>(products: readonly T[]): T[] {
  return [...products].sort((left, right) => {
    if (left.isFavorite !== right.isFavorite) return left.isFavorite ? -1 : 1;
    if (left.posSequence !== right.posSequence) return left.posSequence - right.posSequence;
    if (left.name < right.name) return -1;
    if (left.name > right.name) return 1;
    return 0;
  });
}

/** `_on_change_available_in_pos` and the `write` guard (:47-51,58-62). */
export function selfOrderAvailableAfterWrite(input: {
  readonly availableInPos?: boolean | null;
  readonly selfOrderAvailable: boolean;
}): boolean {
  if (input.availableInPos === false) return false;
  return input.selfOrderAvailable;
}

/** `_compute_self_order_visible` (:53-56). */
export function computeSelfOrderVisible(activeConfigCount: number): boolean {
  return Boolean(activeConfigCount);
}

/** `_can_return_content` product.template image branch (:71-74). */
export function canReturnProductTemplateImageContent(
  fieldName: string | null | undefined,
  selfOrderAvailable: boolean,
): boolean {
  return (fieldName === 'image_512' || fieldName === 'image_128') && selfOrderAvailable;
}

/** `_can_return_content` product.product image branch (product_product.py:30-32). */
export function canReturnProductImageContent(
  fieldName: string | null | undefined,
  selfOrderAvailable: boolean,
): boolean {
  return fieldName === 'image_512' && selfOrderAvailable;
}

/** `_can_return_content` product.tag image branch (product_tag.py:8-11). */
export function canReturnProductTagImageContent(
  fieldName: string | null | undefined,
  visibleToCustomers: boolean,
): boolean {
  return fieldName === 'image' && visibleToCustomers;
}

/** `_can_return_content` pos.category image branch (pos_category.py:10-13). */
export function canReturnPosCategoryImageContent(fieldName: string | null | undefined): boolean {
  return fieldName === 'image_128' || fieldName === 'image_512';
}

/** `_send_availability_status` config notification guard (product_product.py:17-28). */
export function shouldNotifyProductAvailability(input: {
  readonly mode: string;
  readonly accessToken: string | false | null | undefined;
  readonly hasCurrentSession: boolean;
}): boolean {
  return Boolean(input.mode !== 'nothing' && input.accessToken && input.hasCurrentSession);
}

/** `_load_pos_self_data_domain` OR-branch for preset delivery templates (:37-45). */
export function isProductTemplateIncludedInSelfOrderDomain(input: {
  readonly selfOrderAvailable: boolean;
  readonly isDeliveryProductTemplate: boolean;
}): boolean {
  return input.selfOrderAvailable || input.isDeliveryProductTemplate;
}

/** `_load_pos_self_metadata` additional product template union (:76-104). */
export function collectSelfOrderProductTemplateIds(input: {
  readonly baseTemplateIds: readonly number[];
  readonly comboProductTemplateIds: readonly number[];
  readonly optionalProductTemplateIds: readonly number[];
  readonly selfOrderAvailableTemplateIds: ReadonlySet<number>;
  readonly presetDeliveryProductTemplateIds: readonly number[];
  readonly presetServiceFeeProductTemplateIds: readonly number[];
  readonly tipProductTemplateId?: number | null;
}): number[] {
  const result = new Set<number>(input.baseTemplateIds);
  for (const id of [...input.comboProductTemplateIds, ...input.optionalProductTemplateIds]) {
    if (input.selfOrderAvailableTemplateIds.has(id)) result.add(id);
  }
  for (const id of [
    ...input.presetDeliveryProductTemplateIds,
    ...input.presetServiceFeeProductTemplateIds,
  ]) {
    result.add(id);
  }
  if (input.tipProductTemplateId) result.add(input.tipProductTemplateId);
  return [...result];
}
