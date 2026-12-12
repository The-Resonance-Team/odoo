import { describe, expect, test } from 'bun:test';

import {
  computeComposerValues,
  computeScheduleCommunicationsDomain,
  filterTemplateRef,
  selectMailAuthor,
} from '@odoo/addon-event';

// Odoo 20 source: odoo-old/addons/event/models/event_mail.py (pinned
// 67611077d3ee)
//   _filter_template_ref   :324-353
//   _send_mail             :355-381
//   schedule_communications :464-475
// Odoo case: odoo-old/addons/event/tests/test_event_mail_schedule.py
//   test_event_mail_schedule_fail_registration_template_removed :606-612

const dt = (iso: string): Date => new Date(iso);

describe('filterTemplateRef (:324-353)', () => {
  const scheduler = (
    id: number,
    template: { model: string; id: number; name: string; exists: boolean },
  ) => ({
    id,
    notificationType: 'mail' as const,
    eventName: 'TestEvent',
    eventId: 7,
    templateRef: template,
  });

  test('a valid template keeps the scheduler', () => {
    const result = filterTemplateRef([
      scheduler(1, { model: 'mail.template', id: 5, name: 'Reminder', exists: true }),
    ]);
    expect(result).toEqual({ keptIds: [1], invalid: [], missing: [] });
  });

  test('a removed template is missing (test_event_mail_schedule_fail_registration_template_removed)', () => {
    // Unlinking the template removes its schedulers.
    const result = filterTemplateRef([
      scheduler(1, { model: 'mail.template', id: 5, name: 'Reminder', exists: false }),
    ]);
    expect(result.keptIds).toEqual([]);
    expect(result.missing).toEqual([
      {
        id: 1,
        message:
          'Cannot process scheduler 1 (event TestEvent - ID 7) as it refers to non-existent mail.template (ID 5)',
      },
    ]);
  });

  test('a template of another model is invalid', () => {
    const result = filterTemplateRef([
      scheduler(2, { model: 'res.partner', id: 9, name: 'Partner', exists: true }),
    ]);
    expect(result.invalid).toEqual([
      {
        id: 2,
        message:
          'Cannot process scheduler 2 (event TestEvent - ID 7) as it refers to invalid template Partner (ID 9) (res.partner instead of mail.template)',
      },
    ]);
  });
});

describe('selectMailAuthor (_send_mail, :357-364)', () => {
  const base = {
    organizer: { partnerId: 1, email: 'organizer@example.com' },
    company: { partnerId: 2, email: 'company@example.com' },
    user: { partnerId: 3, email: 'user@example.com' },
    rootPartnerId: 4,
  };

  test('the organizer wins, then the company, then the user, then root', () => {
    // Derived from the source: the first candidate with an email.
    expect(selectMailAuthor(base)).toEqual({ source: 'organizer', partnerId: 1 });
    expect(selectMailAuthor({ ...base, organizer: { partnerId: 1, email: '' } })).toEqual({
      source: 'company',
      partnerId: 2,
    });
    expect(
      selectMailAuthor({ ...base, organizer: null, company: { partnerId: 2, email: '' } }),
    ).toEqual({ source: 'user', partnerId: 3 });
    expect(
      selectMailAuthor({
        ...base,
        organizer: null,
        company: { partnerId: 2, email: '' },
        user: { partnerId: 3, email: '' },
      }),
    ).toEqual({ source: 'root', partnerId: 4 });
  });
});

describe('computeComposerValues (:366-377)', () => {
  test('the template email_from wins over the author formatted email', () => {
    expect(
      computeComposerValues({
        registrationModel: 'event.registration',
        registrationIds: [1, 2],
        templateId: 5,
        authorId: 9,
        templateEmailFrom: 'template@example.com',
        authorEmailFormatted: 'Organizer <organizer@example.com>',
      }),
    ).toEqual({
      compositionMode: 'mass_mail',
      forceSend: false,
      model: 'event.registration',
      resIds: [1, 2],
      templateId: 5,
      authorId: 9,
      emailFrom: 'template@example.com',
    });
  });

  test('an empty template email_from falls back to the author', () => {
    expect(
      computeComposerValues({
        registrationModel: 'event.registration',
        registrationIds: [1],
        templateId: 5,
        authorId: 9,
        templateEmailFrom: '',
        authorEmailFormatted: 'Organizer <organizer@example.com>',
      }).emailFrom,
    ).toBe('Organizer <organizer@example.com>');
  });
});

describe('computeScheduleCommunicationsDomain (:465-475)', () => {
  test('active, uncancelled, due, not done, end date for attendee schedulers', () => {
    const now = dt('2021-03-20T14:30:15Z');
    expect(computeScheduleCommunicationsDomain(now)).toEqual([
      ['event_id.active', '=', true],
      ['event_id.kanban_state', '!=', 'cancel'],
      ['scheduled_date', '<=', now],
      ['mail_done', '=', false],
      '|',
      ['interval_type', '!=', 'after_sub'],
      ['event_id.date_end', '>', now],
    ]);
  });
});
