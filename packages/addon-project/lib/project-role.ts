// Pure ports of Odoo 20 project.role field behavior.
// Source: odoo-old/addons/project/models/project_role.py (24 lines).
// Storage, many2many writes and the random source stay in the caller.

/**
 * `_get_default_color` (project_role.py:10-11) draws `randint(1, 11)`:
 * both bounds are included.
 */
export const ROLE_COLOR_MIN = 1;
export const ROLE_COLOR_MAX = 11;

/**
 * `_get_default_color` (:10-11), with the random source as an input:
 * `random` is a uniform draw in [0, 1) and the result is the integer
 * `randint(1, 11)` would return for it.
 */
export function computeRoleDefaultColor(random: number): number {
  return ROLE_COLOR_MIN + Math.floor(random * (ROLE_COLOR_MAX - ROLE_COLOR_MIN + 1));
}

export interface RoleUserDomainCondition {
  readonly field: 'all_group_ids';
  readonly operator: '=';
  readonly value: bigint;
}

/**
 * The `user_ids` domain (:17-24):
 * `[('all_group_ids', '=', env.ref('project.group_project_user').id)]`.
 * The group id is an input and the ORM search stays in the caller.
 */
export function getRoleUserDomain(groupId: bigint): RoleUserDomainCondition {
  return { field: 'all_group_ids', operator: '=', value: groupId };
}
