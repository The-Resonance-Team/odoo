import { describe, expect, test } from 'bun:test';
import type { PrismaService } from '@odoo/pkg-db';

import { MailReadService } from '../../src/mail-read/mail-read.service';

/** Any database access fails the test: malformed input must be rejected first. */
const untouched = new Proxy(
  {},
  {
    get() {
      throw new Error('the database must not be touched');
    },
  },
);
const service = new MailReadService({ client: untouched } as unknown as PrismaService);

const valid = { resModel: 'res.partner', resId: 1n } as const;

describe('MailReadService input validation', () => {
  test('the record reference must be an Odoo model name and a positive bigint', async () => {
    await expect(service.getRecordMail({ ...valid, resModel: '' })).rejects.toMatchObject({
      code: 'invalid_request',
    });
    await expect(
      service.getRecordMail({ ...valid, resModel: 'Res.Partner' }),
    ).rejects.toMatchObject({ code: 'invalid_request' });
    await expect(service.getRecordMail({ ...valid, resId: 1 as never })).rejects.toMatchObject({
      code: 'invalid_request',
    });
    await expect(service.getRecordMail({ ...valid, resId: 0n })).rejects.toMatchObject({
      code: 'invalid_request',
    });
  });

  test('dates, timezones and paging are checked before any query', async () => {
    await expect(
      service.getRecordMail({ ...valid, now: new Date('not a date') }),
    ).rejects.toMatchObject({ code: 'invalid_request' });
    await expect(service.getRecordMail({ ...valid, timeZone: 'Not/AZone' })).rejects.toMatchObject({
      code: 'invalid_request',
    });
    await expect(
      service.getRecordMail({ ...valid, partnerId: null as never }),
    ).rejects.toMatchObject({ code: 'invalid_request' });
    await expect(
      service.getRecordMail({ ...valid, includeArchivedActivities: 'yes' as never }),
    ).rejects.toMatchObject({ code: 'invalid_request' });
    await expect(service.getRecordMail({ ...valid, messageLimit: 0 })).rejects.toMatchObject({
      code: 'invalid_request',
    });
  });
});
