import { describe, expect, test } from 'bun:test';
import {
  MASS_MAILING_ACTION_MODEL,
  MASS_MAILING_ACTION_NAME,
  MASS_MAILING_ACTION_TARGET,
  MASS_MAILING_ACTION_TYPE,
  MASS_MAILING_ACTION_VIEW_MODE,
  RES_PARTNER_MODEL_XMLID,
  buildMassMailAttendeesAction,
  buildMassMailAttendeesDomain,
  canContactAttendees,
  formatMassMailAttendeesDomain,
} from '@odoo/addon-mass-mailing-slides';

// Odoo 20 source: addons/mass_mailing_slides/models/slide_channel.py
// (action_mass_mailing_attendees) and views/slide_channel_views.xml
// (Contact Attendees button invisible when members_count == 0).

describe('action_mass_mailing_attendees (slide.channel)', () => {
  test('builds the mailing action with the channel attendee domain', () => {
    expect(buildMassMailAttendeesAction({ channelIds: [7, 9], mailingModelId: 42 })).toEqual({
      name: 'Mass Mail Course Members',
      type: 'ir.actions.act_window',
      res_model: 'mailing.mailing',
      view_mode: 'form',
      target: 'current',
      context: {
        default_mailing_model_id: 42,
        default_mailing_domain: "[('slide_channel_ids', 'in', [7, 9])]",
        // even if excluded, consider attendee communication might be important
        default_use_exclusion_list: false,
      },
    });
  });

  test('formats the domain as Python repr for integer ids', () => {
    expect(formatMassMailAttendeesDomain([7, 9])).toBe("[('slide_channel_ids', 'in', [7, 9])]");
    expect(formatMassMailAttendeesDomain([1])).toBe("[('slide_channel_ids', 'in', [1])]");
    expect(formatMassMailAttendeesDomain([])).toBe("[('slide_channel_ids', 'in', [])]");
  });

  test('preserves channel id order and supports bigint ids', () => {
    expect(formatMassMailAttendeesDomain([3n, 1n, 2n])).toBe(
      "[('slide_channel_ids', 'in', [3, 1, 2])]",
    );
    expect(buildMassMailAttendeesDomain([3n, 1n, 2n])).toEqual([
      ['slide_channel_ids', 'in', [3n, 1n, 2n]],
    ]);
  });

  test('exposes the action constants and partner model xmlid', () => {
    expect(MASS_MAILING_ACTION_NAME).toBe('Mass Mail Course Members');
    expect(MASS_MAILING_ACTION_TYPE).toBe('ir.actions.act_window');
    expect(MASS_MAILING_ACTION_MODEL).toBe('mailing.mailing');
    expect(MASS_MAILING_ACTION_VIEW_MODE).toBe('form');
    expect(MASS_MAILING_ACTION_TARGET).toBe('current');
    expect(RES_PARTNER_MODEL_XMLID).toBe('base.model_res_partner');
  });
});

describe('contact attendees visibility (slide_channel views)', () => {
  test('visible when the channel has members', () => {
    expect(canContactAttendees(1)).toBe(true);
    expect(canContactAttendees(25)).toBe(true);
  });

  test('hidden when members_count is zero', () => {
    expect(canContactAttendees(0)).toBe(false);
  });
});
