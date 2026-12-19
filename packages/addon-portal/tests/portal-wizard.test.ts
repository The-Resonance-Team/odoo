import { describe, expect, test } from 'bun:test';

import {
  actionOpenModal,
  assertUserEmailUniqueness,
  computeEmailState,
  computeGroupDetails,
  computeUserId,
  computeUserIdsCommands,
  defaultPartnerIds,
  getSimilarUsersDomain,
  getSimilarUsersFields,
  grantAccessCheck,
  grantAccessGroupCommands,
  inviteAgainCheck,
  isPortalSimilarThanUser,
  revokeAccessCheck,
  updatePartnerEmail,
} from '../index';

describe('portal.wizard (wizard/portal_wizard.py)', () => {
  test('_default_partner_ids (:24-36) keeps partners and their contact/other children', () => {
    const partners = new Map<number, { childIds: number[]; childTypes: Record<number, string> }>([
      [1, { childIds: [2, 3, 4], childTypes: { 2: 'contact', 3: 'invoice', 4: 'other' } }],
      [5, { childIds: [2], childTypes: { 2: 'contact' } }],
    ]);
    expect(defaultPartnerIds([1, 5], partners)).toEqual([2, 4, 1, 5]);
    expect(defaultPartnerIds([99], partners)).toEqual([]);
  });

  test('_compute_user_ids (:38-47) creates one wizard user per partner', () => {
    expect(
      computeUserIdsCommands([
        { id: 2, email: 'a@b.c' },
        { id: 3, email: null },
      ]),
    ).toEqual([
      { operation: 'create', values: { partner_id: 2, email: 'a@b.c' } },
      { operation: 'create', values: { partner_id: 3, email: null } },
    ]);
  });

  test('_compute_user_id (:112-116) takes the first user', () => {
    expect(computeUserId([7, 8])).toBe(7);
    expect(computeUserId([])).toBeNull();
  });

  test('_action_open_modal (:62-72)', () => {
    expect(actionOpenModal(4)).toEqual({
      name: 'Portal Access Management',
      type: 'ir.actions.act_window',
      res_model: 'portal.wizard',
      view_mode: 'form',
      res_id: 4,
      target: 'new',
    });
  });

  test('_compute_group_details (:118-132)', () => {
    expect(
      computeGroupDetails({ exists: true, active: true, isInternal: true, isPortal: true }),
    ).toEqual({ isInternal: true, isPortal: false });
    expect(
      computeGroupDetails({ exists: true, active: true, isInternal: false, isPortal: true }),
    ).toEqual({ isInternal: false, isPortal: true });
    expect(
      computeGroupDetails({ exists: true, active: false, isInternal: false, isPortal: true }),
    ).toEqual({ isInternal: false, isPortal: false });
    expect(
      computeGroupDetails({ exists: false, active: false, isInternal: false, isPortal: false }),
    ).toEqual({ isInternal: false, isPortal: false });
  });

  test('_compute_email_state (:97-110)', () => {
    const existingUsers = [{ id: 1, login: 'taken@example.com' }];
    expect(computeEmailState({ normalizedEmail: null, existingUsers, userId: null })).toBe('ko');
    expect(
      computeEmailState({ normalizedEmail: 'taken@example.com', existingUsers, userId: null }),
    ).toBe('exist');
    expect(
      computeEmailState({ normalizedEmail: 'taken@example.com', existingUsers, userId: 1 }),
    ).toBe('ok');
    expect(
      computeEmailState({ normalizedEmail: 'free@example.com', existingUsers, userId: null }),
    ).toBe('ok');
  });

  test('_get_similar_users_domain and fields (:259-270)', () => {
    expect(getSimilarUsersDomain(['a@b.c', 'd@e.f'])).toEqual([
      ['login', 'in', ['a@b.c', 'd@e.f']],
    ]);
    expect(getSimilarUsersFields()).toEqual(['id', 'login']);
  });

  test('_is_portal_similar_than_user (:272-276)', () => {
    expect(
      isPortalSimilarThanUser({
        userLogin: 'a@b.c',
        userId: 2,
        portalNormalizedEmail: 'a@b.c',
        portalUserId: 1,
      }),
    ).toBe(true);
    expect(
      isPortalSimilarThanUser({
        userLogin: 'a@b.c',
        userId: 1,
        portalNormalizedEmail: 'a@b.c',
        portalUserId: 1,
      }),
    ).toBe(false);
    expect(
      isPortalSimilarThanUser({
        userLogin: 'x@y.z',
        userId: 2,
        portalNormalizedEmail: 'a@b.c',
        portalUserId: 1,
      }),
    ).toBe(false);
  });

  test('_assert_user_email_uniqueness (:245-251)', () => {
    expect(assertUserEmailUniqueness({ emailState: 'ok', partnerName: 'P' })).toEqual({ ok: true });
    expect(assertUserEmailUniqueness({ emailState: 'ko', partnerName: 'P' })).toEqual({
      ok: false,
      message: 'The contact "P" does not have a valid email.',
    });
    expect(assertUserEmailUniqueness({ emailState: 'exist', partnerName: 'P' })).toEqual({
      ok: false,
      message: 'The contact "P" has the same email as an existing user',
    });
  });

  test('_update_partner_email (:253-257)', () => {
    expect(
      updatePartnerEmail({
        emailState: 'ok',
        normalizedEmail: 'new@b.c',
        partnerNormalizedEmail: 'old@b.c',
      }),
    ).toEqual({ write: true, email: 'new@b.c' });
    expect(
      updatePartnerEmail({
        emailState: 'ok',
        normalizedEmail: 'same@b.c',
        partnerNormalizedEmail: 'same@b.c',
      }),
    ).toEqual({ write: false, email: null });
    expect(
      updatePartnerEmail({
        emailState: 'exist',
        normalizedEmail: 'new@b.c',
        partnerNormalizedEmail: 'old@b.c',
      }),
    ).toEqual({ write: false, email: null });
  });

  test('action guards (:134-201)', () => {
    expect(grantAccessCheck({ isPortal: false, isInternal: false, partnerName: 'P' })).toEqual({
      ok: true,
    });
    expect(grantAccessCheck({ isPortal: true, isInternal: false, partnerName: 'P' })).toEqual({
      ok: false,
      message: 'The partner "P" already has the portal access.',
    });
    expect(grantAccessCheck({ isPortal: false, isInternal: true, partnerName: 'P' })).toEqual({
      ok: false,
      message: 'The partner "P" already has the portal access.',
    });
    expect(revokeAccessCheck({ isPortal: true, partnerName: 'P' })).toEqual({ ok: true });
    expect(revokeAccessCheck({ isPortal: false, partnerName: 'P' })).toEqual({
      ok: false,
      message: 'The partner "P" has no portal access or is internal.',
    });
    expect(inviteAgainCheck({ isPortal: true, partnerName: 'P' })).toEqual({ ok: true });
    expect(inviteAgainCheck({ isPortal: false, partnerName: 'P' })).toEqual({
      ok: false,
      message: 'You should first grant the portal access to the partner "P".',
    });
  });

  test('grant group commands (:152-158)', () => {
    expect(grantAccessGroupCommands(10, 20)).toEqual([
      [4, 10],
      [3, 20],
    ]);
  });
});
