import { describe, expect, test } from 'bun:test';

import {
  computeAccessWarning,
  computeResourceRef,
  computeShareLink,
  defaultGetValues,
  formatListEn,
  formatShareLogMessage,
  formatSharePartner,
  selectionTargetModel,
  shareNotificationAction,
  splitSharePartners,
} from '../index';

describe('portal.share (wizard/portal_share.py)', () => {
  test('default_get (:12-20)', () => {
    expect(
      defaultGetValues({
        activeModel: 'sale.order',
        activeId: 4,
        baseUrl: 'https://example.com',
        shareUrl: '/mail/view?model=sale.order&res_id=4',
      }),
    ).toEqual({
      res_model: 'sale.order',
      res_id: 4,
      share_link: 'https://example.com/mail/view?model=sale.order&res_id=4',
    });
    expect(
      defaultGetValues({ activeModel: false, activeId: false, baseUrl: 'b', shareUrl: 's' }),
    ).toEqual({ res_model: false, res_id: false, share_link: false });
  });

  test('_selection_target_model (:22-24)', () => {
    expect(
      selectionTargetModel([
        { model: 'res.partner', name: 'Contact' },
        { model: 'sale.order', name: 'Sales Order' },
      ]),
    ).toEqual([
      ['res.partner', 'Contact'],
      ['sale.order', 'Sales Order'],
    ]);
  });

  test('_compute_resource_ref (:34-40)', () => {
    const knownModels = new Set(['res.partner']);
    expect(computeResourceRef({ resModel: 'res.partner', resId: 3, knownModels })).toBe(
      'res.partner,3',
    );
    expect(computeResourceRef({ resModel: 'res.partner', resId: false, knownModels })).toBe(
      'res.partner,0',
    );
    expect(computeResourceRef({ resModel: 'unknown', resId: 3, knownModels })).toBeNull();
    expect(computeResourceRef({ resModel: false, resId: 3, knownModels })).toBeNull();
  });

  test('_compute_share_link (:42-50)', () => {
    expect(
      computeShareLink({
        resModel: 'sale.order',
        resId: 4,
        isPortalMixin: true,
        baseUrl: 'https://e.com',
        shareUrl: '/mail/view?x=1',
      }),
    ).toBe('https://e.com/mail/view?x=1');
    expect(
      computeShareLink({
        resModel: 'sale.order',
        resId: false,
        isPortalMixin: true,
        baseUrl: 'https://e.com',
        shareUrl: '/x',
      }),
    ).toBe(false);
    expect(
      computeShareLink({
        resModel: 'sale.order',
        resId: 4,
        isPortalMixin: false,
        baseUrl: 'https://e.com',
        shareUrl: '/x',
      }),
    ).toBe(false);
    expect(
      computeShareLink({
        resModel: false,
        resId: 4,
        isPortalMixin: true,
        baseUrl: 'https://e.com',
        shareUrl: '/x',
      }),
    ).toBe(false);
  });

  test('_compute_access_warning (:52-59)', () => {
    expect(
      computeAccessWarning({
        resModel: 'sale.order',
        resId: 4,
        isPortalMixin: true,
        accessWarning: 'warning',
      }),
    ).toBe('warning');
    expect(
      computeAccessWarning({
        resModel: 'sale.order',
        resId: 4,
        isPortalMixin: false,
        accessWarning: 'warning',
      }),
    ).toBe(false);
    expect(
      computeAccessWarning({
        resModel: 'sale.order',
        resId: 4,
        isPortalMixin: true,
        accessWarning: null,
      }),
    ).toBe(false);
  });

  test('action_send_mail (:124-147) splits public and signup partners', () => {
    const partnerIds = [1, 2, 3];
    const partnerHasUser = (id: number) => id === 1 || id === 2;
    expect(splitSharePartners({ partnerIds, partnerHasUser, recordHasAccessToken: false })).toEqual(
      { publicPartners: [1, 2], signupPartners: [3] },
    );
    expect(splitSharePartners({ partnerIds, partnerHasUser, recordHasAccessToken: true })).toEqual({
      publicPartners: [1, 2, 3],
      signupPartners: [],
    });
    // `scope or 'b2c' == 'b2c'` is always true: the scope never disables signup.
    expect(
      splitSharePartners({
        partnerIds,
        partnerHasUser,
        recordHasAccessToken: false,
        signupInvitationScope: 'b2b',
      }),
    ).toEqual({ publicPartners: [1, 2], signupPartners: [3] });
  });

  test('_log_share_message formatting (:113-122)', () => {
    expect(formatSharePartner({ name: 'A', email: 'a@b.c' })).toBe('A (a@b.c)');
    expect(formatSharePartner({ name: 'A', email: false })).toBe('A');
    expect(formatListEn([])).toBe('');
    expect(formatListEn(['A'])).toBe('A');
    expect(formatListEn(['A', 'B'])).toBe('A and B');
    expect(formatListEn(['A', 'B', 'C'])).toBe('A, B, and C');
    expect(
      formatShareLogMessage('Sales Order', [
        { name: 'A', email: 'a@b.c' },
        { name: 'B', email: null },
      ]),
    ).toBe('Sales Order shared with A (a@b.c) and B');
  });

  test('action_send_mail notification (:139-147)', () => {
    expect(shareNotificationAction()).toEqual({
      type: 'ir.actions.client',
      tag: 'display_notification',
      params: {
        title: 'Shared successfully',
        message: 'An email invitation has been sent to the selected users.',
        type: 'success',
        sticky: false,
        next: { type: 'ir.actions.act_window_close' },
      },
    });
  });
});
