// Pure avatar card behavior of resource_mail.
// Source: odoo-old/addons/resource_mail/models/resource_resource.py,
// controllers/webclient.py and
// static/src/core/web/avatar_card/avatar_card_patch.js (pinned 67611077d3ee).

import { RESOURCE_MODEL, type ResourceType } from './resource-type';

/**
 * One entry of a mail `Store.FieldList` (`addons/mail/tools/discuss.py:830`):
 * a plain field name, or a to-one relation with the fields method that
 * describes the related record.
 */
export type AvatarCardFieldEntry =
  | { readonly kind: 'field'; readonly name: string }
  | {
      readonly kind: 'one';
      readonly name: string;
      readonly fields: string;
      readonly sudo?: boolean;
    };

/**
 * `_store_avatar_card_fields` (resource_resource.py): the resource extends the
 * avatar card field list with its user (same store method) and its name and
 * type. The mock server patch under static/tests/mock_server mirrors it.
 */
export function extendAvatarCardFields(
  base: readonly AvatarCardFieldEntry[],
): AvatarCardFieldEntry[] {
  return [
    ...base,
    { kind: 'one', name: 'user_id', fields: '_store_avatar_card_fields' },
    { kind: 'field', name: 'name' },
    { kind: 'field', name: 'resource_type' },
  ];
}

/**
 * `_get_supported_avatar_card_models` (controllers/webclient.py) and
 * `AvatarCard.allowedModels` (avatar_card_patch.js): both append the resource
 * model to the same base list.
 */
export function computeAvatarCardModels(base: readonly string[]): string[] {
  return [...base, RESOURCE_MODEL];
}

export interface AvatarCardDisplayAvatarValues {
  readonly model: string;
  readonly resource?: { readonly resource_type?: ResourceType | false } | null;
  readonly superDisplayAvatar: boolean;
}

/**
 * `displayAvatar` (avatar_card_patch.js): a resource shows an avatar unless it
 * is material; other models keep the mail decision.
 */
export function computeAvatarCardDisplayAvatar(values: AvatarCardDisplayAvatarValues): boolean {
  if (values.model === RESOURCE_MODEL) {
    return Boolean(values.resource && values.resource.resource_type !== 'material');
  }
  return values.superDisplayAvatar;
}

export interface AvatarCardNameValues {
  readonly resource?: { readonly name?: string } | null;
  readonly superName?: string;
}

/** `name` (avatar_card_patch.js): the resource name wins, else mail's name. */
export function computeAvatarCardName(values: AvatarCardNameValues): string | undefined {
  return values.resource?.name || values.superName;
}

export interface AvatarCardUserValues<TUser> {
  readonly model: string;
  readonly resource?: { readonly user_id?: TUser | null } | null;
  readonly superUser?: TUser;
}

/**
 * `user` (avatar_card_patch.js): the resource's user for the resource model
 * (absent when the resource has none, so the card offers no chat), else mail's
 * user.
 */
export function computeAvatarCardUser<TUser>(
  values: AvatarCardUserValues<TUser>,
): TUser | undefined {
  if (values.model === RESOURCE_MODEL) {
    return values.resource?.user_id ?? undefined;
  }
  return values.superUser;
}
