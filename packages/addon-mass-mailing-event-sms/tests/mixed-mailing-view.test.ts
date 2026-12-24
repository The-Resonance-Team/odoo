import { describe, expect, test } from 'bun:test';

import {
  MIXED_MAILING_VIEW_XML_ID,
  applyMixedMailingView,
  planInviteContactsAction,
  planMassMailingAttendeesAction,
} from '../index';

// Odoo 20 source: odoo-old/addons/mass_mailing_event_sms/models/event.py.
// action_mass_mailing_attendees: :10-13, action_invite_contacts: :16-19.
// Odoo tests: addons/mass_mailing_event_sms/tests/test_mailing_event.py (Form
// view behavior, not pure). Expected values transcribed from source.

const baseAction = {
  id: 7,
  name: 'Mass Mail Attendees',
  type: 'ir.actions.act_window',
  res_model: 'mailing.mailing',
  view_mode: 'form',
  target: 'current',
  context: {
    default_mailing_model_id: 1,
    default_mailing_domain: "[('event_id', 'in', [1]), ('state', 'not in', ['cancel', 'draft'])]",
  },
};

const mixedViewId = 99;

describe('applyMixedMailingView (action_mass_mailing_attendees / action_invite_contacts)', () => {
  test('sets view_id to the mixed view id', () => {
    expect(applyMixedMailingView(baseAction, mixedViewId)).toEqual({
      ...baseAction,
      view_id: mixedViewId,
    });
  });

  test('aliases match the same transform', () => {
    expect(planMassMailingAttendeesAction(baseAction, mixedViewId)).toEqual(
      applyMixedMailingView(baseAction, mixedViewId),
    );
    expect(planInviteContactsAction(baseAction, mixedViewId)).toEqual(
      applyMixedMailingView(baseAction, mixedViewId),
    );
  });

  test('replaces an existing view_id', () => {
    const withView = { ...baseAction, view_id: 1 };
    expect(applyMixedMailingView(withView, mixedViewId).view_id).toBe(mixedViewId);
  });

  test('the base action is not mutated', () => {
    const action = { ...baseAction };
    applyMixedMailingView(action, mixedViewId);
    expect(action).toEqual(baseAction);
    expect((action as Record<string, unknown>).view_id).toBeUndefined();
  });

  test('context is passed through untouched', () => {
    const result = applyMixedMailingView(baseAction, mixedViewId) as Record<string, unknown>;
    expect(result.context).toEqual(baseAction.context);
  });
});

describe('MIXED_MAILING_VIEW_XML_ID', () => {
  test('matches the Odoo xml id', () => {
    expect(MIXED_MAILING_VIEW_XML_ID).toBe('mass_mailing_sms.mailing_mailing_view_form_mixed');
  });
});
