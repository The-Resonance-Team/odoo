import { describe, expect, test } from 'bun:test';

import {
  computeAvatarCardDisplayAvatar,
  computeAvatarCardModels,
  computeAvatarCardName,
  computeAvatarCardUser,
  extendAvatarCardFields,
  type AvatarCardFieldEntry,
} from '../index';

const MAIL_MODELS = ['res.users', 'res.partner'] as const;

describe('avatar card support', () => {
  test('resource.resource joins the supported models after the mail ones', () => {
    // controllers/webclient.py `_get_supported_avatar_card_models` and
    // avatar_card_patch.js `allowedModels`.
    expect(computeAvatarCardModels(MAIL_MODELS)).toEqual([
      'res.users',
      'res.partner',
      'resource.resource',
    ]);
    expect(computeAvatarCardModels([])).toEqual(['resource.resource']);
  });

  test('the avatar card field list gains user_id, name and resource_type', () => {
    const base: AvatarCardFieldEntry[] = [
      { kind: 'one', name: 'partner_id', fields: '_store_avatar_card_fields' },
      { kind: 'field', name: 'email' },
    ];
    expect(extendAvatarCardFields(base)).toEqual([
      ...base,
      { kind: 'one', name: 'user_id', fields: '_store_avatar_card_fields' },
      { kind: 'field', name: 'name' },
      { kind: 'field', name: 'resource_type' },
    ]);
    // The mock server patch does the same:
    // res.one("user_id", "_store_avatar_card_fields"); res.extend(["name", "resource_type"]).
    expect(base).toHaveLength(2);
  });

  test('a material resource shows no avatar; a human one does', () => {
    const values = { model: 'resource.resource', superDisplayAvatar: false };
    expect(
      computeAvatarCardDisplayAvatar({ ...values, resource: { resource_type: 'material' } }),
    ).toBe(false);
    expect(computeAvatarCardDisplayAvatar({ ...values, resource: { resource_type: 'user' } })).toBe(
      true,
    );
    // A human resource without a user still has a human avatar.
    expect(computeAvatarCardDisplayAvatar({ ...values, resource: {} })).toBe(true);
    expect(computeAvatarCardDisplayAvatar({ ...values, resource: null })).toBe(false);
  });

  test('other models keep the mail avatar decision', () => {
    expect(computeAvatarCardDisplayAvatar({ model: 'res.partner', superDisplayAvatar: true })).toBe(
      true,
    );
    expect(
      computeAvatarCardDisplayAvatar({ model: 'res.partner', superDisplayAvatar: false }),
    ).toBe(false);
  });

  test('the resource name wins, else the mail name', () => {
    expect(computeAvatarCardName({ resource: { name: 'Pierre' }, superName: 'Fallback' })).toBe(
      'Pierre',
    );
    expect(computeAvatarCardName({ resource: { name: '' }, superName: 'Fallback' })).toBe(
      'Fallback',
    );
    expect(computeAvatarCardName({ resource: null, superName: 'Fallback' })).toBe('Fallback');
  });

  test('the card user is the resource user, absent without one', () => {
    const pierre = { id: 7, name: 'Pierre' };
    expect(
      computeAvatarCardUser({ model: 'resource.resource', resource: { user_id: pierre } }),
    ).toEqual(pierre);
    // No user: no "Send message" button on the card.
    expect(computeAvatarCardUser({ model: 'resource.resource', resource: {} })).toBeUndefined();
    expect(computeAvatarCardUser({ model: 'resource.resource', resource: null })).toBeUndefined();
    expect(
      computeAvatarCardUser({ model: 'resource.resource', resource: { user_id: null } }),
    ).toBeUndefined();
  });

  test('other models keep the mail user', () => {
    const partnerUser = { id: 3 };
    expect(
      computeAvatarCardUser({
        model: 'res.partner',
        resource: { user_id: { id: 9 } },
        superUser: partnerUser,
      }),
    ).toBe(partnerUser);
    expect(computeAvatarCardUser({ model: 'res.partner' })).toBeUndefined();
  });
});
