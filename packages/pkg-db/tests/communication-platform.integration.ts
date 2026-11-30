import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { seedBase, statesOf } from './kernel-platform-helpers';
import { inRolledBackTransaction, sqlState } from './modern-test-helpers';

// Slice S2 (communication platform): tables are derived from the name map entries of the S2 storage map.
type Entry = { prismaModel: string; sourceMap: string; sidecarOf?: string; columns: string[] };
const nameMap = JSON.parse(
  readFileSync(new URL('../docs/odoo-name-map.json', import.meta.url), 'utf8'),
) as { models: Record<string, Entry> };
const s2 = Object.values(nameMap.models).filter(
  (entry) => entry.sourceMap === 'schema-communication-platform-map.md',
);
const sidecars = s2.filter((entry) => entry.sidecarOf).map((entry) => entry.prismaModel);
const ownTables = s2.filter((entry) => !entry.sidecarOf);
const idTables = ownTables
  .filter((entry) => entry.columns.includes('id'))
  .map((e) => e.prismaModel);
const linkTables = ownTables.filter((e) => !e.columns.includes('id')).map((e) => e.prismaModel);

test('slice S2 table counts match the storage map', () => {
  expect(idTables.length + linkTables.length).toBe(104);
  expect(linkTables.length).toBe(30);
  expect(sidecars.length).toBe(44);
});

test('slice S2 tables exist, ids are identity and no timestamp is naive', async () => {
  await inRolledBackTransaction(async (client) => {
    const all = [...idTables, ...linkTables, ...sidecars];
    const found = (
      await client.query<{ table_name: string }>(
        `SELECT table_name FROM information_schema.tables
         WHERE table_schema = current_schema() AND table_name = ANY($1)`,
        [all],
      )
    ).rows.map((row) => row.table_name);
    expect(found.sort()).toEqual([...all].sort());
    const identity = (
      await client.query<{ table_name: string; attidentity: string; has_default: boolean }>(
        `SELECT c.relname AS table_name, a.attidentity, a.atthasdef AS has_default
         FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid
         WHERE c.relnamespace = current_schema()::regnamespace AND a.attname = 'id'
           AND c.relname = ANY($1) ORDER BY c.relname`,
        [idTables],
      )
    ).rows;
    expect(identity.map((row) => row.table_name)).toEqual([...idTables].sort());
    expect(identity.filter((row) => row.attidentity !== 'a' || row.has_default)).toEqual([]);
    const naive = (
      await client.query(
        `SELECT table_name, column_name FROM information_schema.columns
         WHERE table_schema = current_schema() AND table_name = ANY($1)
           AND data_type = 'timestamp without time zone'`,
        [all],
      )
    ).rows;
    expect(naive).toEqual([]);
  });
});

async function seedChannel(client: Parameters<typeof seedBase>[0]) {
  await seedBase(client);
  await client.query(`
    INSERT INTO "DiscussChannel" (id, name, channel_type) OVERRIDING SYSTEM VALUE
      VALUES (1, 'general', 'channel');
    INSERT INTO "MailGuest" (id, name, access_token) OVERRIDING SYSTEM VALUE VALUES (1, 'g', 'tok');
  `);
}

test('discuss channel and member constraints follow the Odoo definitions', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedChannel(client);
    const rejected = [
      `INSERT INTO "DiscussChannel" (name, channel_type) VALUES ('c', 'chat')`,
      `INSERT INTO "DiscussChannel" (name, channel_type, member_indices) VALUES ('c', 'channel', '1,2')`,
      `INSERT INTO "DiscussChannel" (name, channel_type, member_indices, is_readonly) VALUES ('c', 'chat', '1,2', true)`,
      `INSERT INTO "DiscussChannel" (name, channel_type, group_public_id) VALUES ('c', 'group', 1)`,
      `INSERT INTO "DiscussChannel" (name, channel_type, default_display_mode) VALUES ('c', 'channel', 'wide')`,
      `INSERT INTO "DiscussChannelMember" (channel_id, new_message_separator) VALUES (1, 0)`,
      `INSERT INTO "DiscussChannelMember" (channel_id, new_message_separator, partner_id, guest_id) VALUES (1, 0, 1, 1)`,
      `INSERT INTO "MailIceServer" (server_type, uri) VALUES ('relay', 'turn:x')`,
    ];
    expect((await statesOf(client, rejected)).map(([, state]) => state)).toEqual(
      rejected.map(() => '23514'),
    );
    const accepted = [
      `INSERT INTO "DiscussChannel" (name, channel_type, member_indices, uuid) VALUES ('c1', 'chat', '1,2', 'u1')`,
      `INSERT INTO "DiscussChannelMember" (channel_id, new_message_separator, partner_id) VALUES (1, 0, 1)`,
      `INSERT INTO "DiscussChannelMember" (channel_id, new_message_separator, guest_id) VALUES (1, 0, 1)`,
      `INSERT INTO "MailIceServer" (server_type, uri) VALUES ('turn', 'turn:x')`,
    ];
    expect((await statesOf(client, accepted)).map(([, state]) => state)).toEqual(
      accepted.map(() => null),
    );
    const duplicates = [
      `INSERT INTO "DiscussChannel" (name, channel_type, member_indices) VALUES ('c2', 'chat', '1,2')`,
      `INSERT INTO "DiscussChannel" (name, channel_type, uuid) VALUES ('c3', 'channel', 'u1')`,
      `INSERT INTO "DiscussChannelMember" (channel_id, new_message_separator, partner_id) VALUES (1, 0, 1)`,
      `INSERT INTO "DiscussChannelMember" (channel_id, new_message_separator, guest_id) VALUES (1, 0, 1)`,
    ];
    expect((await statesOf(client, duplicates)).map(([, state]) => state)).toEqual(
      duplicates.map(() => '23505'),
    );
  });
});

test('mail alias uniqueness works with and without a domain', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedBase(client);
    await client.query(`
      INSERT INTO "ModelMetadata" (id, name, technical_name, "order") OVERRIDING SYSTEM VALUE
        VALUES (1, '{"en_US":"Partner"}', 'res.partner', 'id');
      INSERT INTO "MailAliasDomain" (id, name, bounce_alias, catchall_alias) OVERRIDING SYSTEM VALUE
        VALUES (1, 'example.test', 'bounce', 'catchall');
    `);
    const alias = (name: string, domain: string) =>
      `INSERT INTO "MailAlias" (alias_name, alias_domain_id, alias_contact, alias_defaults, alias_model_id)
       VALUES ('${name}', ${domain}, 'everyone', '{}', 1)`;
    expect(await sqlState(client, alias('sales', '1'))).toBeNull();
    expect(await sqlState(client, alias('sales', '1'))).toBe('23505');
    expect(await sqlState(client, alias('sales', 'NULL'))).toBeNull();
    expect(await sqlState(client, alias('sales', 'NULL'))).toBe('23505');
    expect(await sqlState(client, alias('other', '1'))).toBeNull();
    expect(
      await sqlState(
        client,
        `INSERT INTO "MailAliasDomain" (name, bounce_alias, catchall_alias) VALUES ('example.test', 'bounce', 'c2')`,
      ),
    ).toBe('23505');
    expect(
      await sqlState(
        client,
        `INSERT INTO "MailAliasDomain" (name, bounce_alias, catchall_alias) VALUES ('example.test', 'b2', 'catchall')`,
      ),
    ).toBe('23505');
  });
});

test('translated columns, closed selections and ranges are constrained', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedBase(client);
    await client.query(`
      INSERT INTO "ResourceCalendar" (id, name, calendar_type) OVERRIDING SYSTEM VALUE VALUES (1, 'w', 'fixed');
    `);
    expect(
      await sqlState(
        client,
        `INSERT INTO "ResourceCalendar" (name, calendar_type) VALUES ('x', 'weekly')`,
      ),
    ).toBe('23514');
    const rejected = [
      `INSERT INTO "DigestDigest" (name, periodicity) VALUES ('"x"'::jsonb, 'daily')`,
      `INSERT INTO "DigestDigest" (name, periodicity) VALUES ('{"en_US":"d"}', 'hourly')`,
      `INSERT INTO "ResourceResource" (calendar_id, name, resource_type, time_efficiency, tz)
       VALUES (1, 'r', 'user', 0, 'UTC')`,
      `INSERT INTO "ResourceCalendarAttendance" (calendar_id, dayofweek, hour_from, hour_to, duration_hours)
       VALUES (1, '0', 8, 12, 25)`,
      `INSERT INTO "RatingRating" (res_id, rating) VALUES (1, 6)`,
      `INSERT INTO "MailPoll" (poll_question, start_message_id) VALUES ('q', 1)`,
    ];
    const states = (await statesOf(client, rejected)).map(([, state]) => state);
    expect(states.slice(0, 5)).toEqual(['23514', '23514', '23514', '23514', '23514']);
    expect(states[5]).toBe('23503');
    const accepted = [
      `INSERT INTO "DigestDigest" (name, periodicity) VALUES ('{"en_US":"d"}', 'daily')`,
      `INSERT INTO "ResourceResource" (calendar_id, name, resource_type, time_efficiency, tz)
       VALUES (1, 'r', 'user', 100, 'UTC')`,
      `INSERT INTO "RatingRating" (res_id, rating) VALUES (1, 5)`,
    ];
    expect((await statesOf(client, accepted)).map(([, state]) => state)).toEqual(
      accepted.map(() => null),
    );
  });
});

test('sidecars and own foreign keys follow ondelete rules', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedChannel(client);
    await client.query(`
      INSERT INTO "DiscussChannelMember" (id, channel_id, new_message_separator, partner_id)
        OVERRIDING SYSTEM VALUE VALUES (1, 1, 0, 1);
      INSERT INTO "PartnerMail" (partner_id, email_normalized) VALUES (1, 'u@example.test');
      INSERT INTO "UserMail" (user_id, notification_type) VALUES (7, 'email');
    `);
    await client.query(`DELETE FROM "DiscussChannel" WHERE id = 1`);
    expect(
      (await client.query(`SELECT count(*)::int AS n FROM "DiscussChannelMember"`)).rows[0],
    ).toEqual({ n: 0 });
    expect(await sqlState(client, `DELETE FROM "User" WHERE id = 7`)).toBeNull();
    expect((await client.query(`SELECT count(*)::int AS n FROM "UserMail"`)).rows[0]).toEqual({
      n: 0,
    });
    expect(
      await sqlState(
        client,
        `INSERT INTO "UserMail" (user_id, notification_type) VALUES (99, 'email')`,
      ),
    ).toBe('23503');
  });
});

test('a gif favorite belongs to one user and cannot repeat', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedBase(client);
    const favorite = (gif: string) =>
      `INSERT INTO "DiscussGifFavorite" (user_id, tenor_gif_id) VALUES (7, '${gif}')`;
    expect(await sqlState(client, favorite('g1'))).toBeNull();
    expect(await sqlState(client, favorite('g1'))).toBe('23505');
    expect(await sqlState(client, favorite('g2'))).toBeNull();
    expect(
      await sqlState(
        client,
        `INSERT INTO "DiscussGifFavorite" (user_id, tenor_gif_id) VALUES (99, 'g3')`,
      ),
    ).toBe('23503');
  });
});
