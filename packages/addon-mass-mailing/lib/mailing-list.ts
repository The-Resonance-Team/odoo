// Pure ports of mailing.list display and merge ordering.
// Source: odoo-old/addons/mass_mailing/models/mailing_list.py
//   _compute_display_name      :128-136
//   action_mailing_lists_merge :204-220
//   _mailing_get_default_domain :427-428
// The SQL merge, the archive guard and the actions stay with the caller.

/** `_order` of mailing.list (mailing_list.py:17). */
export const MAILING_LIST_ORDER = 'create_date DESC, id DESC';

/** `_compute_display_name` (mailing_list.py:128-136): the recipient count in a formatted context. */
export function computeListDisplayName(input: {
  name: string;
  contactCount: number;
  formattedDisplayName: boolean;
}): string {
  if (input.formattedDisplayName) {
    return `${input.name}\t --${input.contactCount} Recipients--`;
  }
  return input.name;
}

/**
 * `action_mailing_lists_merge` destination choice (mailing_list.py:204-220):
 * the list with the most contacts, then the most mailings, then the lowest id.
 */
export function sortMailingListsForMerge(
  lists: readonly { id: number; contactCount: number; mailingCount: number }[],
): { id: number; contactCount: number; mailingCount: number }[] {
  return [...lists].sort((left, right) => {
    const leftKey = [left.contactCount, left.mailingCount, -left.id];
    const rightKey = [right.contactCount, right.mailingCount, -right.id];
    for (let index = 0; index < leftKey.length; index += 1) {
      if (leftKey[index] !== rightKey[index]) {
        return rightKey[index] - leftKey[index];
      }
    }
    return 0;
  });
}

/** `_mailing_get_default_domain` (mailing_list.py:427-428): recipients of the mailing's lists. */
export function computeMailingListDefaultDomain(
  contactListIds: readonly number[],
): [string, string, number[]] {
  return ['list_ids', 'in', [...contactListIds]];
}
