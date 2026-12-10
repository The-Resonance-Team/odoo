import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { getPrisma, PrismaModule, PrismaService } from '@odoo/pkg-db';
import { EXPECTED_MIGRATIONS, historyThrough, migrationSql } from '@odoo/pkg-db/migration-fixture';
import { Client } from 'pg';

import { MailReadModule } from '../../src/mail-read/mail-read.module';
import { MailReadService } from '../../src/mail-read/mail-read.service';

/**
 * Disposable-Postgres harness for the mail read integration test.
 * Creates one uniquely named database on a loopback PostgreSQL 19 server
 * named by MAIL_READ_TEST_ADMIN_URL, replays the full migration history
 * through the public '@odoo/pkg-db/migration-fixture' entry, seeds a model
 * registry entry, partners, a subtype, an activity type, messages (with
 * notifications), a follower and activities for one record, and drops the
 * database on cleanup. Fails closed when the variable is absent or not
 * loopback.
 */
export interface MailReadHarness {
  readonly recordId: bigint;
  readonly otherRecordId: bigint;
  readonly authorPartnerId: bigint;
  readonly followerPartnerId: bigint;
  readonly subtypeId: bigint;
  readonly activityTypeId: bigint;
  readonly messageNewId: bigint;
  readonly messageOldId: bigint;
  readonly foreignMessageId: bigint;
  readonly followerId: bigint;
  readonly activityActiveId: bigint;
  readonly activityNoTzId: bigint;
  readonly activityArchivedId: bigint;
  readonly service: MailReadService;
  readonly pg: Client;
  cleanup: () => Promise<void>;
}

function adminUrlFromEnv(): URL {
  const raw = process.env.MAIL_READ_TEST_ADMIN_URL;
  if (!raw) throw new Error('MAIL_READ_TEST_ADMIN_URL is required');
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('MAIL_READ_TEST_ADMIN_URL is not a valid URL');
  }
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['127.0.0.1', 'localhost'].includes(url.hostname) ||
    url.search ||
    url.hash
  ) {
    throw new Error('MAIL_READ_TEST_ADMIN_URL must be a loopback PostgreSQL URL without options');
  }
  return url;
}

export async function createMailReadHarness(): Promise<MailReadHarness> {
  const adminUrl = adminUrlFromEnv();
  const dbName = `mailread_${crypto.randomUUID().replaceAll('-', '')}`;
  if (!/^mailread_[0-9a-f]{32}$/.test(dbName)) throw new Error('unsafe test database name');
  const admin = new Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  let client: Client | undefined;
  let prismaClient: ReturnType<typeof getPrisma> | undefined;
  try {
    await admin.query(`CREATE DATABASE "${dbName}"`);
    const testUrl = new URL(adminUrl);
    testUrl.pathname = `/${dbName}`;
    testUrl.search = '';
    testUrl.hash = '';
    client = new Client({ connectionString: testUrl.toString() });
    await client.connect();

    const lastMigration = EXPECTED_MIGRATIONS[EXPECTED_MIGRATIONS.length - 1]!;
    const scripts = await Promise.all(
      historyThrough(lastMigration).map((name) => migrationSql(name)),
    );
    await scripts.reduce(async (prior, sql) => {
      await prior;
      await client!.query(sql);
    }, Promise.resolve());

    const db = client;
    const id = async (sql: string, params: unknown[] = []): Promise<bigint> =>
      BigInt((await db.query<{ id: string }>(sql, params)).rows[0]!.id);

    await db.query(
      `INSERT INTO "ModelMetadata" (name, technical_name, "order")
       VALUES ('{"en_US":"Contact"}'::jsonb, 'res.partner', 'name')`,
    );
    const authorPartnerId = await id(
      `INSERT INTO "Partner" (name, email) VALUES ('Author', 'author@example.com') RETURNING id`,
    );
    const followerPartnerId = await id(
      `INSERT INTO "Partner" (name, email) VALUES ('Follower', 'follower@example.com') RETURNING id`,
    );
    const recordId = await id(`INSERT INTO "Partner" (name) VALUES ('Contact A') RETURNING id`);
    const otherRecordId = await id(
      `INSERT INTO "Partner" (name) VALUES ('Contact B') RETURNING id`,
    );
    const subtypeId = await id(
      `INSERT INTO "MailMessageSubtype" (name, res_model, is_default, internal)
       VALUES ('{"en_US":"Discussions","vi_VN":"Thảo luận"}'::jsonb, 'res.partner', true, false)
       RETURNING id`,
    );
    const activityTypeId = await id(
      `INSERT INTO "MailActivityType" (name, summary, delay_count, delay_unit, delay_from)
       VALUES ('{"en_US":"Call","vi_VN":"Gọi"}'::jsonb, '{"en_US":"Call summary"}'::jsonb, 2, 'days', 'current_date')
       RETURNING id`,
    );
    const messageOldId = await id(
      `INSERT INTO "MailMessage" (subject, body, date, message_type, subtype_id, model, res_id, email_from, is_internal)
       VALUES ('Older', '<p>Second</p>', '2026-01-02T03:04:05Z', 'notification', $1, 'res.partner', $2, NULL, NULL)
       RETURNING id`,
      [subtypeId, recordId],
    );
    const messageNewId = await id(
      `INSERT INTO "MailMessage" (subject, body, date, message_type, subtype_id, model, res_id, author_id, email_from, is_internal)
       VALUES ('Newer', '<p>Hello <b>world</b></p>', '2026-01-03T03:04:05Z', 'comment', $1, 'res.partner', $2, $3, 'author@example.com', true)
       RETURNING id`,
      [subtypeId, recordId, authorPartnerId],
    );
    const foreignMessageId = await id(
      `INSERT INTO "MailMessage" (subject, message_type, model, res_id)
       VALUES ('Other model', 'comment', 'res.company', $1) RETURNING id`,
      [recordId],
    );
    await db.query(
      `INSERT INTO "MailNotification" (mail_message_id, res_partner_id, notification_type, notification_status, is_read)
       VALUES ($1, $2, 'inbox', 'ready', false), ($3, $2, 'email', 'exception', true)`,
      [messageNewId, followerPartnerId, messageOldId],
    );
    const followerId = await id(
      `INSERT INTO "MailFollower" (res_model, res_id, partner_id)
       VALUES ('res.partner', $1, $2) RETURNING id`,
      [recordId, followerPartnerId],
    );
    await db.query(`INSERT INTO "MailFollowerSubtype" (follower_id, subtype_id) VALUES ($1, $2)`, [
      followerId,
      subtypeId,
    ]);
    const activityActiveId = await id(
      `INSERT INTO "MailActivity" (res_model, res_id, activity_type_id, summary, note, date_deadline, active, user_tz, automated)
       VALUES ('res.partner', $1, $2, 'Stored summary', '<p>note</p>', '2026-01-05', NULL, 'Asia/Tokyo', true)
       RETURNING id`,
      [recordId, activityTypeId],
    );
    const activityNoTzId = await id(
      `INSERT INTO "MailActivity" (res_model, res_id, activity_type_id, date_deadline, active, user_tz)
       VALUES ('res.partner', $1, $2, '2026-01-05', true, NULL)
       RETURNING id`,
      [recordId, activityTypeId],
    );
    const activityArchivedId = await id(
      `INSERT INTO "MailActivity" (res_model, res_id, activity_type_id, summary, date_deadline, date_done, active)
       VALUES ('res.partner', $1, $2, 'Archived summary', '2026-01-01', '2026-01-02', false)
       RETURNING id`,
      [recordId, activityTypeId],
    );

    process.env.DATABASE_URL = testUrl.toString();
    prismaClient = getPrisma();
    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, MailReadModule],
    })
      .overrideProvider(PrismaService)
      .useValue({ client: prismaClient })
      .compile();
    const service = moduleRef.get(MailReadService);

    return {
      recordId,
      otherRecordId,
      authorPartnerId,
      followerPartnerId,
      subtypeId,
      activityTypeId,
      messageNewId,
      messageOldId,
      foreignMessageId,
      followerId,
      activityActiveId,
      activityNoTzId,
      activityArchivedId,
      service,
      pg: db,
      cleanup: async () => {
        await prismaClient?.$disconnect().catch(() => undefined);
        await db.end().catch(() => undefined);
        await admin
          .query(
            `SELECT pg_terminate_backend(pid) FROM pg_stat_activity
             WHERE datname = $1 AND pid <> pg_backend_pid()`,
            [dbName],
          )
          .catch(() => undefined);
        await admin.query(`DROP DATABASE IF EXISTS "${dbName}"`).catch(() => undefined);
        await admin.end().catch(() => undefined);
      },
    };
  } catch (error) {
    await prismaClient?.$disconnect().catch(() => undefined);
    await client?.end().catch(() => undefined);
    await admin.query(`DROP DATABASE IF EXISTS "${dbName}"`).catch(() => undefined);
    await admin.end().catch(() => undefined);
    throw error;
  }
}
