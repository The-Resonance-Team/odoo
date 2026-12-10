import { afterAll, beforeAll, describe, expect, test } from 'bun:test';

import { createMailReadHarness, type MailReadHarness } from './mail-read.harness';

/**
 * Mail read behaviour on a real disposable PostgreSQL (see harness).
 * Run explicitly with MAIL_READ_TEST_ADMIN_URL set:
 *   bun test --check ./test/mail-read/mail-read.integration.ts
 */
let harness: MailReadHarness;

/** 2026-01-04T16:00Z is already January 5 in Tokyo: the deadline is today there. */
const NOW = new Date('2026-01-04T16:00:00Z');

beforeAll(async () => {
  harness = await createMailReadHarness();
}, 600_000);

afterAll(async () => {
  await harness?.cleanup();
}, 120_000);

describe('MailReadService on disposable PostgreSQL', () => {
  test('one record reads its messages, follower and activity normalized', async () => {
    const mail = await harness.service.getRecordMail({
      resModel: 'res.partner',
      resId: harness.recordId,
      partnerId: harness.followerPartnerId,
      now: NOW,
      timeZone: 'Asia/Tokyo',
    });
    expect(mail).not.toBeNull();
    expect(mail).toMatchObject({
      resModel: 'res.partner',
      resId: harness.recordId,
      messageTotal: 2,
      messageLimit: 50,
      messageOffset: 0,
    });

    // Odoo mail.message order is id desc; another model's message is excluded.
    expect(mail?.messages.map((message) => message.id)).toEqual([
      harness.messageNewId,
      harness.messageOldId,
    ]);
    expect(mail?.messages.map((message) => message.id)).not.toContain(harness.foreignMessageId);
    const [newer, older] = mail!.messages;
    expect(newer).toMatchObject({
      subject: 'Newer',
      body: '<p>Hello <b>world</b></p>',
      // _compute_preview: inner content of the HTML body.
      preview: 'Hello world',
      messageType: 'comment',
      subtype: { id: harness.subtypeId, name: 'Discussions' },
      author: {
        id: harness.authorPartnerId,
        name: 'Author',
        email: 'author@example.com',
      },
      emailFrom: 'author@example.com',
      isInternal: true,
      hasError: false,
      // _compute_needaction: an unread notification of the current partner.
      needaction: true,
      attachmentIds: [],
    });
    expect(older).toMatchObject({
      subject: 'Older',
      preview: 'Second',
      // A NULL is_internal reads as Odoo's false default.
      isInternal: false,
      // _compute_has_error: the exception notification.
      hasError: true,
      needaction: false,
    });

    expect(mail?.followers).toHaveLength(1);
    expect(mail?.followers[0]).toMatchObject({
      id: harness.followerId,
      partner: { id: harness.followerPartnerId, name: 'Follower' },
      // MailFollowers._compute_display_name reads the partner display name.
      displayName: 'Follower',
      subtypes: [{ id: harness.subtypeId, name: 'Discussions' }],
    });

    expect(mail?.activities).toHaveLength(2);
    expect(mail?.activities[0]).toMatchObject({
      id: harness.activityActiveId,
      // NULL active reads as Odoo's true default.
      active: true,
      // _compute_state from the stored user_tz: today in Tokyo, planned in UTC.
      state: 'today',
      // _compute_summary: the type summary wins over the stored one.
      summary: 'Call summary',
      displayName: 'Call summary',
      note: '<p>note</p>',
      dateDeadline: '2026-01-05',
      dateDone: null,
      storedDateDone: null,
      activityType: {
        id: harness.activityTypeId,
        name: 'Call',
        summary: 'Call summary',
        delayCount: 2,
        delayUnit: 'days',
        delayFrom: 'current_date',
        delayLabel: '2 days',
      },
      userTz: 'Asia/Tokyo',
      automated: true,
    });
    // No stored user_tz: the input timezone is used for the state.
    expect(mail?.activities[1]).toMatchObject({
      id: harness.activityNoTzId,
      userTz: null,
      state: 'today',
    });
  });

  test('needaction stays unassigned without a current partner', async () => {
    const mail = await harness.service.getRecordMail({
      resModel: 'res.partner',
      resId: harness.recordId,
      now: NOW,
    });
    expect(mail?.messages.map((message) => message.needaction)).toEqual([null, null]);
    // Without a timezone input the no-user_tz activity is judged in UTC, where
    // the January 5 deadline is still tomorrow; the stored Asia/Tokyo one stays today.
    expect(mail?.activities.map((activity) => activity.state)).toEqual(['today', 'planned']);
  });

  test('archived activities are hidden by default and readable on request', async () => {
    const hidden = await harness.service.getRecordMail({
      resModel: 'res.partner',
      resId: harness.recordId,
      now: NOW,
    });
    expect(hidden?.activities.map((activity) => activity.id)).toEqual([
      harness.activityActiveId,
      harness.activityNoTzId,
    ]);

    const all = await harness.service.getRecordMail({
      resModel: 'res.partner',
      resId: harness.recordId,
      now: NOW,
      includeArchivedActivities: true,
    });
    // mail.activity order is date_deadline asc, id asc.
    expect(all?.activities.map((activity) => activity.id)).toEqual([
      harness.activityArchivedId,
      harness.activityActiveId,
      harness.activityNoTzId,
    ]);
    expect(all?.activities[0]).toMatchObject({
      active: false,
      state: 'done',
      // _compute_date_done keeps the stored archive date.
      dateDone: '2026-01-02',
      storedDateDone: '2026-01-02',
    });
  });

  test('the requested language resolves translated JSON fields', async () => {
    const mail = await harness.service.getRecordMail({
      resModel: 'res.partner',
      resId: harness.recordId,
      language: 'vi_VN',
      now: NOW,
    });
    expect(mail?.messages[0]?.subtype?.name).toBe('Thảo luận');
    expect(mail?.followers[0]?.subtypes[0]?.name).toBe('Thảo luận');
    expect(mail?.activities[0]?.activityType?.name).toBe('Gọi');
    // The type summary has no vi_VN value: the en_US one is used.
    expect(mail?.activities[0]?.activityType?.summary).toBe('Call summary');
  });

  test('messages are paged with an explicit bound and total', async () => {
    const first = await harness.service.getRecordMail({
      resModel: 'res.partner',
      resId: harness.recordId,
      messageLimit: 1,
    });
    expect(first?.messageTotal).toBe(2);
    expect(first?.messages.map((message) => message.id)).toEqual([harness.messageNewId]);
    const second = await harness.service.getRecordMail({
      resModel: 'res.partner',
      resId: harness.recordId,
      messageLimit: 1,
      messageOffset: 1,
    });
    expect(second?.messages.map((message) => message.id)).toEqual([harness.messageOldId]);
  });

  test('a record without any mail reads empty collections', async () => {
    const mail = await harness.service.getRecordMail({
      resModel: 'res.partner',
      resId: harness.otherRecordId,
    });
    expect(mail).toEqual({
      resModel: 'res.partner',
      resId: harness.otherRecordId,
      messages: [],
      messageTotal: 0,
      messageLimit: 50,
      messageOffset: 0,
      activities: [],
      followers: [],
    });
  });

  test('an unregistered model reads as not found', async () => {
    expect(await harness.service.getRecordMail({ resModel: 'res.unknown', resId: 1n })).toBeNull();
  });

  test('malformed input fails before touching the database', async () => {
    await expect(
      harness.service.getRecordMail({ resModel: '', resId: harness.recordId }),
    ).rejects.toMatchObject({ code: 'invalid_request' });
    await expect(
      harness.service.getRecordMail({
        resModel: 'res.partner',
        resId: harness.recordId,
        timeZone: 'Not/AZone',
      }),
    ).rejects.toMatchObject({ code: 'invalid_request' });
    await expect(
      harness.service.getRecordMail({
        resModel: 'res.partner',
        resId: harness.recordId,
        messageLimit: 0,
      }),
    ).rejects.toMatchObject({ code: 'invalid_request' });
  });
});
