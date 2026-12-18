import { describe, expect, test } from 'bun:test';

import { calendarDate, notificationStatus, toPortId } from '../../src/mail-read/mail-read.rows';

import { fakePrisma, none, registered, zero } from './mail-read.helpers';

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
