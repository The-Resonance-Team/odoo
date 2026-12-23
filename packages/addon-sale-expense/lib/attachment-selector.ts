// Pure ports of the sale_expense attachment selector field component.
// Source: odoo-old/addons/sale_expense/static/src/views/attachment_selector.js
// (pinned 67611077d3ee)
//   items getter :18-20
//   isSelected   :22-24
//   onChange      :26-29
// The OWL component, the record update and the field registry stay in the web
// client.

export interface AttachmentSelectorItem {
  readonly id: number | string | bigint;
  readonly name?: string | null;
  readonly selected?: boolean;
}

/** The items getter (:18-20): the field value, or an empty list. */
export function getAttachmentItems(
  value: readonly AttachmentSelectorItem[] | null | undefined,
): readonly AttachmentSelectorItem[] {
  return value ?? [];
}

// JS `==` between the primitive ids the widget uses (number, bigint, string):
// their string forms match for integral ids.
function sameId(left: unknown, right: unknown): boolean {
  return String(left) === String(right);
}

/**
 * isSelected (:22-24): a faithful port, including Odoo's bug. `includes` takes
 * a search element, not a predicate, so comparing items to the callback
 * function never matches: the result is always false.
 */
export function isAttachmentSelected(
  selectedAttachments: readonly AttachmentSelectorItem[],
  id: unknown,
): boolean {
  const predicate = (item: AttachmentSelectorItem) => sameId(item.id, id) && Boolean(item.selected);
  return (selectedAttachments as readonly unknown[]).includes(predicate);
}

/**
 * onChange (:26-29): the first item whose id loosely equals the clicked one
 * gets the new checked state. Odoo mutates the array in place and raises on a
 * missing item; the port returns a new array and throws a plain Error.
 */
export function updateAttachmentSelection(
  items: readonly AttachmentSelectorItem[],
  resId: unknown,
  checked: boolean,
): readonly AttachmentSelectorItem[] {
  const index = items.findIndex((item) => sameId(item.id, resId));
  if (index === -1) {
    throw new Error(`attachment ${String(resId)} not found in the selection`);
  }
  return items.map((item, itemIndex) =>
    itemIndex === index ? { ...item, selected: checked } : item,
  );
}
