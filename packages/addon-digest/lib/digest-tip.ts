// digest.tip fields and defaults.
// Source: odoo-old/addons/digest/models/digest_tip.py (pinned 67611077d3ee):6-22.
// The model has no computes or checks in Odoo 20.

import type { Domain } from '@odoo/addon-mail';

/** _order (:9): tips are shown by sequence. */
export const DIGEST_TIP_ORDER = 'sequence';

/**
 * Field defaults (:11-21): sequence 1 and the base.group_user group. The
 * group default is a record (`env.ref('base.group_user')`) in Odoo; the port
 * names its xml id and the caller resolves the id.
 */
export const DIGEST_TIP_DEFAULTS = {
  sequence: 1,
  groupXmlId: 'base.group_user',
} as const;

/**
 * _compute_tips (:366-372), the search domain: tips the user has not received,
 * restricted to the user's groups or to no group. Odoo writes the legacy list
 * `[leaf, '|', leaf, leaf]`; the port returns its prefix form.
 */
export function buildTipSearchDomain(userId: bigint, groupIds: readonly bigint[]): Domain {
  return [
    '&',
    ['user_ids', '!=', userId],
    '|',
    ['group_id', 'in', [...groupIds]],
    ['group_id', '=', false],
  ];
}
