import { describe, expect, test } from 'bun:test';

import { MIXED_MAILING_FORM_VIEW_XMLID, actionMassMailingTrackSpeakers } from '../index';
import type { MassMailingTrackSpeakersAction } from '../index';

// Odoo 20 source: odoo-old/addons/mass_mailing_event_track_sms/models/event.py
// :10-13, overriding mass_mailing_event_track/models/event_event.py:10-25.
// The addon ships no tests/ directory at the pin.

const reprDomain = (): string =>
  "[( 'event_id', 'in', [7] ), ( 'stage_id.is_cancel', '!=', True )]";

const baseAction = (): MassMailingTrackSpeakersAction & {
  readonly name: string;
  readonly type: 'ir.actions.act_window';
  readonly res_model: 'mailing.mailing';
  readonly view_mode: 'form';
  readonly target: 'current';
  readonly context: {
    readonly default_mailing_model_id: bigint;
    readonly default_mailing_domain: string;
    readonly default_subject: string;
    readonly default_use_exclusion_list: boolean;
  };
} => ({
  name: 'Mass Mail Attendees',
  type: 'ir.actions.act_window',
  res_model: 'mailing.mailing',
  view_mode: 'form',
  target: 'current',
  context: {
    default_mailing_model_id: 42n,
    default_mailing_domain: reprDomain(),
    default_subject: 'Event: Conf',
    default_use_exclusion_list: false,
  },
});

describe('actionMassMailingTrackSpeakers (event.py:10-13)', () => {
  test('exposes the mixed SMS/mail form view xmlid', () => {
    expect(MIXED_MAILING_FORM_VIEW_XMLID).toBe('mass_mailing_sms.mailing_mailing_view_form_mixed');
  });

  test('sets view_id to the mixed form view and preserves the base action', () => {
    const result = actionMassMailingTrackSpeakers(baseAction(), 101n);
    expect(result).toEqual({
      ...baseAction(),
      view_id: 101n,
    });
    expect(result.view_id).toBe(101n);
  });

  test('overrides an existing view_id, including a falsy one', () => {
    expect(actionMassMailingTrackSpeakers({ ...baseAction(), view_id: 55n }, 101n).view_id).toBe(
      101n,
    );
    expect(actionMassMailingTrackSpeakers({ ...baseAction(), view_id: null }, 101n).view_id).toBe(
      101n,
    );
  });

  test('does not mutate the base action', () => {
    const action = { ...baseAction(), view_id: 55n };
    const result = actionMassMailingTrackSpeakers(action, 101n);
    expect(action.view_id).toBe(55n);
    expect(result).not.toBe(action);
  });

  test('works on a minimal opaque action', () => {
    expect(actionMassMailingTrackSpeakers({}, 101n)).toEqual({ view_id: 101n });
  });
});
