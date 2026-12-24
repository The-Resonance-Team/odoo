// Pure resource type values shared by the resource_mail avatar widgets.
// Source: odoo-old/addons/resource/models/resource_resource.py (pinned
// 67611077d3ee) and
// addons/resource_mail/static/src/core/common/resource_resource_model.js.

/** Model whose records the avatar widgets show. */
export const RESOURCE_MODEL = 'resource.resource';

/** Model of the `user_id` many2one of a resource (`resource_resource.py:53`). */
export const RESOURCE_USER_MODEL = 'res.users';

/** `resource_type` values of `resource.resource` (`resource_resource.py:48-52`). */
export type ResourceType = 'user' | 'material';

/** The `resource_type` Selection pairs, labels included (`resource_resource.py:48-52`). */
export const RESOURCE_TYPE_SELECTION: readonly (readonly [ResourceType, string])[] = [
  ['user', 'Human'],
  ['material', 'Material'],
];

/**
 * `resource_type` field default (`resource_resource.py:50`). The web client
 * record model repeats it: `resource_type = "user"` in
 * `resource_resource_model.js`.
 */
export const RESOURCE_TYPE_DEFAULT: ResourceType = 'user';

export function isResourceType(value: unknown): value is ResourceType {
  return value === 'user' || value === 'material';
}

/** English label of a resource type (the caller translates it). */
export function resourceTypeLabel(resourceType: ResourceType): string | undefined {
  return RESOURCE_TYPE_SELECTION.find(([value]) => value === resourceType)?.[1];
}

/**
 * Which avatar a resource renders. The many2many option template and
 * `ResourceTag` show the `build` icon for a material resource and the avatar
 * for a human one; the many2one templates draw nothing for an unset type.
 */
export type ResourceDisplayKind = 'avatar' | 'material' | 'none';

export function computeResourceDisplayKind(
  resourceType?: ResourceType | false,
): ResourceDisplayKind {
  if (resourceType === 'material') {
    return 'material';
  }
  if (resourceType === 'user') {
    return 'avatar';
  }
  return 'none';
}

/** Fields the web client record model declares for `resource.resource`. */
export interface ResourceResourceRecord {
  readonly id: number;
  readonly name?: string;
  readonly resource_type: ResourceType;
  readonly user_id?: number;
}
