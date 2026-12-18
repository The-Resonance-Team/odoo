import { describe, expect, test } from 'bun:test';
import type { PrismaService } from '@odoo/pkg-db';

import { calendarDate, notificationStatus, toPortId } from '../../src/mail-read/mail-read.rows';
import { MailReadService } from '../../src/mail-read/mail-read.service';

/** One recorded Prisma call: the delegate operation and its arguments. */
interface Call {
  readonly operation: string;
  readonly args: unknown;
}

type Answer = (args: unknown) => unknown;

/**
 * Minimal Prisma client: each delegate operation answers through the given
 * function and records its arguments. An operation without an answer throws,
 * so a test proves exactly which queries a read performs.
 */
function fakePrisma(answers: {
  model?: Answer;
  messages?: Answer;
  messageCount?: Answer;
  followers?: Answer;
  activities?: Answer;
}): { service: MailReadService; calls: Call[] } {
  const calls: Call[] = [];
  const answer =
    (operation: string, fn: Answer | undefined) =>
    async (args: unknown): Promise<unknown> => {
      calls.push({ operation, args });
      if (fn === undefined) throw new Error(operation + ' must not be called');
      return fn(args);
    };
  const client = {
    modelMetadata: { findUnique: answer('modelMetadata.findUnique', answers.model) },
    mailMessage: {
      findMany: answer('mailMessage.findMany', answers.messages),
      count: answer('mailMessage.count', answers.messageCount),
    },
    mailFollower: { findMany: answer('mailFollower.findMany', answers.followers) },
    mailActivity: { findMany: answer('mailActivity.findMany', answers.activities) },
  };
  return { service: new MailReadService({ client } as unknown as PrismaService), calls };
}

/** The registry always resolves in these tests unless a test says otherwise. */
const registered: Answer = () => ({ id: 1n });
const none: Answer = () => [];
const zero: Answer = () => 0;

const NOW = new Date('2026-01-04T16:00:00Z');

function messageRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 11n,
    subject: null,
    body: null,
    date: null,
    messageType: 'comment',
    parentId: null,
    messageId: null,
    authorGuestId: null,
    emailFrom: null,
    isInternal: null,
    author: null,
    subtype: null,
    attachments: [{ attachmentId: 3n }],
    notifications: [
      { resPartnerId: 7n, isRead: false, notificationStatus: 'ready' },
      { resPartnerId: null, isRead: null, notificationStatus: 'not-a-status' },
    ],
    ...overrides,
  };
}

function activityRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 21n,
    userId: null,
    roleId: null,
    summary: 'Stored summary',
    note: null,
    dateDeadline: new Date('2026-01-05T00:00:00Z'),
    dateDone: null,
    active: null,
    automated: null,
    resName: null,
    userTz: null,
    activityType: null,
    ...overrides,
  };
}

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

describe('MailReadService queries', () => {
  const read = () =>
    fakePrisma({
      model: registered,
      messages: none,
      messageCount: zero,
      followers: none,
      activities: none,
    });

  test('the record registry, mail tables and page bounds shape the queries', async () => {
    const { service, calls } = read();
    await service.getRecordMail({
      resModel: 'res.partner',
      resId: 42n,
      messageLimit: 10,
      messageOffset: 20,
    });
    const byOperation = Object.fromEntries(calls.map((call) => [call.operation, call.args]));
    expect(byOperation['modelMetadata.findUnique']).toEqual({
      where: { technicalName: 'res.partner' },
      select: { id: true },
    });
    expect(byOperation['mailMessage.findMany']).toMatchObject({
      where: { model: 'res.partner', resId: 42n },
      orderBy: { id: 'desc' },
      take: 10,
      skip: 20,
    });
    expect(byOperation['mailMessage.count']).toEqual({
      where: { model: 'res.partner', resId: 42n },
    });
    expect(byOperation['mailFollower.findMany']).toMatchObject({
      where: { resModel: 'res.partner', resId: 42n },
      orderBy: { id: 'asc' },
    });
    expect(byOperation['mailActivity.findMany']).toMatchObject({
      // active_test: the rewrite stores the default as NULL.
      where: { resModel: 'res.partner', resId: 42n, OR: [{ active: true }, { active: null }] },
      orderBy: [{ dateDeadline: 'asc' }, { id: 'asc' }],
    });
  });

  test('archived activities are requested without the active filter', async () => {
    const { service, calls } = read();
    await service.getRecordMail({
      resModel: 'res.partner',
      resId: 42n,
      includeArchivedActivities: true,
    });
    expect(calls.find((call) => call.operation === 'mailActivity.findMany')?.args).toMatchObject({
      where: { resModel: 'res.partner', resId: 42n },
    });
  });
});

describe('mail-read row helpers', () => {
  test('a stored date column reads as its calendar day', () => {
    expect(calendarDate(new Date('2026-01-05T00:00:00Z'))).toBe('2026-01-05');
  });

  test('only the known notification selection values are kept', () => {
    expect(notificationStatus('exception')).toBe('exception');
    expect(notificationStatus('sent')).toBe('sent');
    expect(notificationStatus('not-a-status')).toBeNull();
    expect(notificationStatus(null)).toBeNull();
  });

  test('bigint ids widen for the number-typed ports', () => {
    expect(toPortId(7n)).toBe(7);
  });
});
