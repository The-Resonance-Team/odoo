import { describe, expect, test } from 'bun:test';

import {
  buildAttendeesMailingDomain,
  buildInviteContactsContext,
  buildMassMailingAttendeesContext,
  planInviteContactsAction,
  planMassMailingAttendeesAction,
} from '../index';

// Odoo source: odoo-old/addons/mass_mailing_event/models/event_event.py:8-33.

describe('buildAttendeesMailingDomain', () => {
  test('single event id', () => {
    expect(buildAttendeesMailingDomain([5])).toBe(
      "[('event_id', 'in', [5]), ('state', 'not in', ['cancel', 'draft'])]",
    );
  });

  test('multiple ids in order', () => {
    expect(buildAttendeesMailingDomain([3, 1, 2])).toBe(
      "[('event_id', 'in', [3, 1, 2]), ('state', 'not in', ['cancel', 'draft'])]",
    );
  });

  test('no ids', () => {
    expect(buildAttendeesMailingDomain([])).toBe(
      "[('event_id', 'in', []), ('state', 'not in', ['cancel', 'draft'])]",
    );
  });

  test('ids are copied', () => {
    const ids = [7, 8];
    const domain = buildAttendeesMailingDomain(ids);
    ids.push(9);
    expect(domain).toBe("[('event_id', 'in', [7, 8]), ('state', 'not in', ['cancel', 'draft'])]");
  });
});

describe('buildMassMailingAttendeesContext', () => {
  test('context fields from Odoo event_event.py:10-17', () => {
    expect(
      buildMassMailingAttendeesContext({
        eventIds: [10],
        eventName: 'Conference',
        eventRegistrationModelId: 42,
      }),
    ).toEqual({
      default_mailing_model_id: 42,
      default_mailing_domain:
        "[('event_id', 'in', [10]), ('state', 'not in', ['cancel', 'draft'])]",
      default_subject: 'Event: Conference',
      default_use_exclusion_list: false,
    });
  });
});

describe('planMassMailingAttendeesAction', () => {
  test('full action dict', () => {
    expect(
      planMassMailingAttendeesAction({
        eventIds: [10],
        eventName: 'Conference',
        eventRegistrationModelId: 42,
      }),
    ).toEqual({
      name: 'Mass Mail Attendees',
      type: 'ir.actions.act_window',
      res_model: 'mailing.mailing',
      view_mode: 'form',
      target: 'current',
      context: {
        default_mailing_model_id: 42,
        default_mailing_domain:
          "[('event_id', 'in', [10]), ('state', 'not in', ['cancel', 'draft'])]",
        default_subject: 'Event: Conference',
        default_use_exclusion_list: false,
      },
    });
  });

  test('does not mutate input ids', () => {
    const eventIds = [1, 2];
    planMassMailingAttendeesAction({
      eventIds,
      eventName: 'X',
      eventRegistrationModelId: 1,
    });
    expect(eventIds).toEqual([1, 2]);
  });
});

describe('buildInviteContactsContext', () => {
  test('context fields from Odoo event_event.py:24-32', () => {
    expect(buildInviteContactsContext({ eventName: 'Gala', resPartnerModelId: 7 })).toEqual({
      default_mailing_model_id: 7,
      default_subject: 'Event: Gala',
    });
  });
});

describe('planInviteContactsAction', () => {
  test('full action dict', () => {
    expect(planInviteContactsAction({ eventName: 'Gala', resPartnerModelId: 7 })).toEqual({
      name: 'Mass Mail Invitation',
      type: 'ir.actions.act_window',
      res_model: 'mailing.mailing',
      view_mode: 'form',
      target: 'current',
      context: {
        default_mailing_model_id: 7,
        default_subject: 'Event: Gala',
      },
    });
  });
});
