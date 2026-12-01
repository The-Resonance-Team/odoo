import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { inRolledBackTransaction, sqlState } from './modern-test-helpers';

// Slice S20 (website-community-events): the deferred tier 10 to 15 website community and event addons (blog, events, forum, slides). New tables carry the exact Odoo table name through @@map (Q5);
// sidecars keep the Prisma model name (ADR 0006).
type Entry = {
  prismaModel: string;
  table?: string;
  sourceMap: string;
  sidecarOf?: string;
  columns: string[];
};
const nameMap = JSON.parse(
  readFileSync(new URL('../docs/odoo-name-map.json', import.meta.url), 'utf8'),
) as { models: Record<string, Entry> };
const s20 = Object.values(nameMap.models).filter(
  (entry) => entry.sourceMap === 'schema-website-community-events-map.md',
);
const physical = (entry: Entry) => entry.table ?? entry.prismaModel;
const ownTables = s20.filter((entry) => !entry.sidecarOf);
const sidecars = s20.filter((entry) => entry.sidecarOf);

test('slice S20 counts match the storage map', () => {
  expect(ownTables).toHaveLength(47);
  expect(ownTables.filter((entry) => entry.columns.includes('id'))).toHaveLength(34);
  expect(sidecars).toHaveLength(38);
  expect(sidecars.reduce((sum, entry) => sum + entry.columns.length - 1, 0)).toBe(67);
  expect(ownTables.every((entry) => entry.table !== undefined)).toBe(true);
});

test('slice S20 tables exist under their physical names with the mapped columns', async () => {
  await inRolledBackTransaction(async (client) => {
    const columns = (
      await client.query<{ table_name: string; column_name: string; data_type: string }>(
        `SELECT table_name, column_name, data_type FROM information_schema.columns
         WHERE table_schema = current_schema() AND table_name = ANY($1)`,
        [s20.map(physical)],
      )
    ).rows;
    const byTable = new Map<string, string[]>();
    columns.forEach((row) =>
      byTable.set(row.table_name, [...(byTable.get(row.table_name) ?? []), row.column_name]),
    );
    s20.forEach((entry) =>
      expect([...(byTable.get(physical(entry)) ?? [])].sort()).toEqual([...entry.columns].sort()),
    );
    expect(columns.filter((row) => row.data_type === 'timestamp without time zone')).toEqual([]);
    const pascal = await client.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = current_schema() AND table_name = ANY($1)`,
      [ownTables.map((entry) => entry.prismaModel).filter((name) => name !== name.toLowerCase())],
    );
    expect(pascal.rows).toEqual([]);
  });
});

test('no S20 table points at a tax or fiscal position table (Q6)', async () => {
  await inRolledBackTransaction(async (client) => {
    const names = s20.map(physical);
    const links = await client.query(
      `SELECT c.conrelid::regclass::text AS source, c.confrelid::regclass::text AS target
       FROM pg_constraint c
       WHERE c.contype = 'f' AND c.connamespace = current_schema()::regnamespace
         AND c.conrelid::regclass::text = ANY($1)
         AND c.confrelid::regclass::text ~* '(tax|fiscal)'`,
      [names.flatMap((name) => [name, `"${name}"`])],
    );
    expect(links.rows).toEqual([]);
    const columns = await client.query(
      `SELECT table_name, column_name FROM information_schema.columns
       WHERE table_schema = current_schema() AND table_name = ANY($1) AND column_name ~ '(fiscal|tax_id)'`,
      [names],
    );
    expect(columns.rows).toEqual([]);
  });
});

const insert = (table: string, values: Record<string, string>) =>
  `INSERT INTO ${table} (${Object.keys(values).join(', ')}) VALUES (${Object.values(values).join(', ')})`;

test('slide CHECKs copied from Odoo hold', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(`SET LOCAL session_replication_role = replica`); // FK targets are not seeded
    const state = (sql: string) => sqlState(client, sql);
    const channel = (extra: Record<string, string> = {}) =>
      insert('slide_channel', {
        channel_type: "'training'",
        enroll: "'public'",
        name: `'{"en_US":"Course"}'::jsonb`,
        visibility: "'public'",
        ...extra,
      });
    expect(await state(channel())).toBeNull();
    expect(await state(channel({ visibility: "'members'", enroll: "'invite'" }))).toBeNull();
    expect(await state(channel({ visibility: "'members'" }))).toBe('23514');
    expect(await state(channel({ visibility: "'secret'" }))).toBe('23514');
    const member = (partner: string, completion: string) =>
      insert('slide_channel_partner', {
        channel_id: '1',
        partner_id: partner,
        member_status: "'joined'",
        completion,
      });
    expect(await state(member('1', '100'))).toBeNull();
    expect(await state(member('2', '101'))).toBe('23514');
    expect(await state(member('3', '-1'))).toBe('23514');
    const slide = (extra: Record<string, string> = {}) =>
      insert('slide_slide', {
        channel_id: '1',
        name: `'{"en_US":"Slide"}'::jsonb`,
        slide_category: "'document'",
        source_type: "'external'",
        ...extra,
      });
    expect(await state(slide({ url: "'https://example.com'" }))).toBeNull();
    expect(await state(slide({ html_content: `'{"en_US":"x"}'::jsonb` }))).toBeNull();
    expect(
      await state(slide({ url: "'https://example.com'", html_content: `'{"en_US":"x"}'::jsonb` })),
    ).toBe('23514');
    const progress = (slideId: string, vote: string) =>
      insert('slide_slide_partner', { slide_id: slideId, partner_id: '1', vote });
    expect(await state(progress('1', '1'))).toBeNull();
    expect(await state(progress('2', '-1'))).toBeNull();
    expect(await state(progress('3', '2'))).toBe('23514');
    const resource = (extra: Record<string, string>) =>
      insert('slide_slide_resource', { slide_id: '1', ...extra });
    expect(
      await state(resource({ resource_type: "'url'", link: "'https://example.com'" })),
    ).toBeNull();
    expect(await state(resource({ resource_type: "'url'" }))).toBe('23514');
    expect(await state(resource({ resource_type: "'file'" }))).toBeNull();
    expect(await state(resource({ resource_type: "'file'", link: "'https://example.com'" }))).toBe(
      '23514',
    );
  });
});

test('unique keys of the membership, vote, tag and booth registration tables hold', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(`SET LOCAL session_replication_role = replica`);
    const state = (sql: string) => sqlState(client, sql);
    const twice = async (sql: string) => {
      expect(await state(sql)).toBeNull();
      expect(await state(sql)).toBe('23505');
    };
    await twice(
      insert('slide_channel_partner', {
        channel_id: '1',
        partner_id: '1',
        member_status: "'joined'",
      }),
    );
    await twice(insert('slide_slide_partner', { slide_id: '1', partner_id: '1' }));
    await twice(insert('forum_post_vote', { post_id: '1', user_id: '1', vote: "'1'" }));
    await twice(insert('forum_tag', { forum_id: '1', name: "'odoo'" }));
    await twice(insert('slide_tag', { name: `'{"en_US":"Tag"}'::jsonb` }));
    await twice(insert('blog_tag', { name: `'{"en_US":"Tag"}'::jsonb` }));
    await twice(
      insert('event_booth_registration', { sale_order_line_id: '1', event_booth_id: '1' }),
    );
    expect(await state(insert('forum_tag', { forum_id: '2', name: "'odoo'" }))).toBeNull();
    // `slide_channel.forum_id` lives in the website_slides_forum sidecar and is unique.
    const forumOf = (channel: string) =>
      insert('"SlideChannelWebsiteSlidesForum"', { slide_channel_id: channel, forum_id: '5' });
    expect(await state(forumOf('1'))).toBeNull();
    expect(await state(forumOf('2'))).toBe('23505');
  });
});

test('forum tags are indexed by forum and post count', async () => {
  await inRolledBackTransaction(async (client) => {
    const index = await client.query<{ indexdef: string }>(
      `SELECT indexdef FROM pg_indexes
       WHERE schemaname = current_schema() AND indexname = 'forum_tag__forum_id_posts_count_idx'`,
    );
    expect(index.rows).toHaveLength(1);
    expect(index.rows[0]?.indexdef).toContain('posts_count DESC');
  });
});
