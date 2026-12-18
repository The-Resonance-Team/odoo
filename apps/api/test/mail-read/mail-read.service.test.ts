import { describe, expect, test } from 'bun:test';

import {
  NOW,
  activityRow,
  fakePrisma,
  messageRow,
  none,
  registered,
  zero,
} from './mail-read.helpers';

describe('MailReadService normalization', () => {
  test('an unregistered model is not found and no mail table is read', async () => {
    const { service, calls } = fakePrisma({ model: () => null });
    expect(await service.getRecordMail({ resModel: 'res.unknown', resId: 1n })).toBeNull();
    expect(calls.map((call) => call.operation)).toEqual(['modelMetadata.findUnique']);
  });

  test('a NULL message body previews empty and NULL flags read as false', async () => {
    const { service } = fakePrisma({
      model: registered,
      messages: () => [messageRow()],
      messageCount: () => 1,
      followers: none,
      activities: none,
    });
    const mail = await service.getRecordMail({
      resModel: 'res.partner',
      resId: 1n,
      partnerId: 7n,
      now: NOW,
    });
    expect(mail?.messages[0]).toEqual({
      id: 11n,
      subject: null,
      body: null,
      preview: '',
      date: null,
      messageType: 'comment',
      subtype: null,
      parentId: null,
      messageId: null,
      author: null,
      authorGuestId: null,
      emailFrom: null,
      isInternal: false,
      hasError: false,
      // An unread notification of the current partner.
      needaction: true,
      attachmentIds: [3n],
    });
  });

  test('an unknown notification status is not an error and a read one is not needaction', async () => {
    const { service } = fakePrisma({
      model: registered,
      messages: () => [
        messageRow({
          notifications: [
            { resPartnerId: 7n, isRead: true, notificationStatus: 'sent' },
            { resPartnerId: 7n, isRead: false, notificationStatus: 'unknown' },
          ],
        }),
      ],
      messageCount: () => 1,
      followers: none,
      activities: none,
    });
    const mail = await service.getRecordMail({
      resModel: 'res.partner',
      resId: 1n,
      partnerId: 7n,
      now: NOW,
    });
    // 'unknown' maps to no selection value and 'sent' is not an error status;
    // needaction only reads the partner and the read flag.
    expect(mail?.messages[0]?.hasError).toBe(false);
    expect(mail?.messages[0]?.needaction).toBe(true);

    const { service: anonymous } = fakePrisma({
      model: registered,
      messages: () => [messageRow()],
      messageCount: () => 1,
      followers: none,
      activities: none,
    });
    const withoutPartner = await anonymous.getRecordMail({
      resModel: 'res.partner',
      resId: 1n,
      now: NOW,
    });
    expect(withoutPartner?.messages[0]?.needaction).toBeNull();
  });

  test('an activity without type or done date falls back to the input timezone and today', async () => {
    const { service } = fakePrisma({
      model: registered,
      messages: none,
      messageCount: zero,
      followers: none,
      activities: () => [activityRow({ active: false, dateDone: null })],
    });
    const mail = await service.getRecordMail({
      resModel: 'res.partner',
      resId: 1n,
      timeZone: 'Asia/Tokyo',
      now: NOW,
    });
    expect(mail?.activities[0]).toMatchObject({
      activityType: null,
      summary: 'Stored summary',
      displayName: 'Stored summary',
      active: false,
      automated: false,
      // Archived without a stored date: today's UTC date.
      dateDone: '2026-01-04',
      storedDateDone: null,
      state: 'done',
      userTz: null,
    });
    // The January 5 deadline is today in Tokyo.
    expect(mail?.activities[0]?.dateDeadline).toBe('2026-01-05');
  });

  test('translated subtype and activity type text follows the requested language', async () => {
    const { service } = fakePrisma({
      model: registered,
      messages: () => [
        messageRow({ subtype: { id: 2n, name: { en_US: 'Discussions', vi_VN: 'Thảo luận' } } }),
      ],
      messageCount: () => 1,
      followers: () => [
        {
          id: 5n,
          createdAt: null,
          partner: { id: 9n, name: 'Follower', email: null },
          subtypes: [{ subtype: { id: 2n, name: { en_US: 'Discussions', vi_VN: 'Thảo luận' } } }],
        },
      ],
      activities: () => [
        activityRow({
          activityType: {
            id: 4n,
            name: { en_US: 'Call', vi_VN: 'Gọi' },
            summary: { en_US: 'Call summary' },
            delayCount: null,
            delayUnit: 'days',
            delayFrom: 'current_date',
          },
        }),
      ],
    });
    const mail = await service.getRecordMail({
      resModel: 'res.partner',
      resId: 1n,
      language: 'vi_VN',
      now: NOW,
    });
    expect(mail?.messages[0]?.subtype).toEqual({ id: 2n, name: 'Thảo luận' });
    expect(mail?.followers[0]?.subtypes).toEqual([{ id: 2n, name: 'Thảo luận' }]);
    expect(mail?.activities[0]?.activityType).toMatchObject({
      name: 'Gọi',
      summary: 'Call summary',
      delayCount: 0,
      delayLabel: '0 days',
    });
  });
});
