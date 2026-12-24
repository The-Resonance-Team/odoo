import { describe, expect, test } from 'bun:test';

import {
  EVENT_TRACK_MAILING_ENABLED,
  MASS_MAILING_TRACK_SPEAKERS_ACTION_NAME,
  MASS_MAILING_TRACK_SPEAKERS_MODEL,
  MASS_MAILING_TRACK_SPEAKERS_MODEL_XMLID,
  MASS_MAILING_TRACK_SPEAKERS_TARGET,
  MASS_MAILING_TRACK_SPEAKERS_VIEW_MODE,
  buildMassMailingTrackSpeakersAction,
  buildMassMailingTrackSpeakersContext,
  eventTrackMailingDefaultDomain,
  massMailingTrackSpeakersDomain,
  massMailingTrackSpeakersSubject,
} from '../index';

// Odoo 20 source: odoo-old/addons/mass_mailing_event_track
//   models/event_event.py  action_mass_mailing_track_speakers :9-25
//   models/event_track.py  _mailing_enabled :7, _mailing_get_default_domain :9-10
// Odoo tests: mass_mailing_event_track ships none. Expectations derive from
// the source.

describe('eventTrackMailingDefaultDomain (_mailing_get_default_domain, event_track.py :9-10)', () => {
  test('excludes cancelled track stages', () => {
    expect(eventTrackMailingDefaultDomain()).toEqual([['stage_id.is_cancel', '=', false]]);
  });

  test('returns a fresh list', () => {
    const a = eventTrackMailingDefaultDomain();
    const b = eventTrackMailingDefaultDomain();
    expect(a).toEqual(b);
    expect(a).not.toBe(b);
  });
});

describe('EVENT_TRACK_MAILING_ENABLED (_mailing_enabled, event_track.py :7)', () => {
  test('is enabled', () => {
    expect(EVENT_TRACK_MAILING_ENABLED).toBe(true);
  });
});

describe('massMailingTrackSpeakersDomain (action context domain, event_event.py :18)', () => {
  test('targets selected events and excludes cancelled stages', () => {
    expect(massMailingTrackSpeakersDomain([3, 7])).toEqual([
      ['event_id', 'in', [3, 7]],
      ['stage_id.is_cancel', '!=', true],
    ]);
  });

  test('copies the event ids', () => {
    const ids = [1, 2];
    const domain = massMailingTrackSpeakersDomain(ids);
    ids.push(9);
    expect(domain[0]).toEqual(['event_id', 'in', [1, 2]]);
  });

  test('empty event selection yields an empty id list', () => {
    expect(massMailingTrackSpeakersDomain([])[0]).toEqual(['event_id', 'in', []]);
  });
});

describe('massMailingTrackSpeakersSubject (default_subject, event_event.py :19)', () => {
  test('formats the English subject with the event name', () => {
    expect(massMailingTrackSpeakersSubject('OpenWood')).toBe('Event: OpenWood');
  });
});

describe('buildMassMailingTrackSpeakersContext (action context, event_event.py :15-23)', () => {
  test('builds the mailing composer context', () => {
    expect(buildMassMailingTrackSpeakersContext([5], 'My Event', 42)).toEqual({
      default_mailing_model_id: 42,
      default_mailing_domain: [
        ['event_id', 'in', [5]],
        ['stage_id.is_cancel', '!=', true],
      ],
      default_subject: 'Event: My Event',
      default_use_exclusion_list: false,
    });
  });

  test('keeps exclusion list disabled for speaker communication', () => {
    const context = buildMassMailingTrackSpeakersContext([1], 'E', 9);
    expect(context.default_use_exclusion_list).toBe(false);
  });
});

describe('buildMassMailingTrackSpeakersAction (action_mass_mailing_track_speakers, event_event.py :9-25)', () => {
  test('returns the mailing action window with the speaker context', () => {
    expect(buildMassMailingTrackSpeakersAction([10, 11], 'Conf', 77)).toEqual({
      name: MASS_MAILING_TRACK_SPEAKERS_ACTION_NAME,
      type: 'ir.actions.act_window',
      res_model: MASS_MAILING_TRACK_SPEAKERS_MODEL,
      view_mode: MASS_MAILING_TRACK_SPEAKERS_VIEW_MODE,
      target: MASS_MAILING_TRACK_SPEAKERS_TARGET,
      context: {
        default_mailing_model_id: 77,
        default_mailing_domain: [
          ['event_id', 'in', [10, 11]],
          ['stage_id.is_cancel', '!=', true],
        ],
        default_subject: 'Event: Conf',
        default_use_exclusion_list: false,
      },
    });
  });

  test('action metadata matches the source literals', () => {
    expect(MASS_MAILING_TRACK_SPEAKERS_ACTION_NAME).toBe('Mass Mail Attendees');
    expect(MASS_MAILING_TRACK_SPEAKERS_MODEL).toBe('mailing.mailing');
    expect(MASS_MAILING_TRACK_SPEAKERS_VIEW_MODE).toBe('form');
    expect(MASS_MAILING_TRACK_SPEAKERS_TARGET).toBe('current');
    expect(MASS_MAILING_TRACK_SPEAKERS_MODEL_XMLID).toBe('website_event_track.model_event_track');
  });

  test('each call returns a fresh action', () => {
    const a = buildMassMailingTrackSpeakersAction([1], 'A', 1);
    const b = buildMassMailingTrackSpeakersAction([1], 'A', 1);
    expect(a).toEqual(b);
    expect(a).not.toBe(b);
    expect(a.context).not.toBe(b.context);
  });
});
