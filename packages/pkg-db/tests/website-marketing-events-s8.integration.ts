import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { seedBase } from './kernel-platform-helpers';
import { inRolledBackTransaction, sqlState } from './modern-test-helpers';

// Slice S8 (website, marketing and events): the ported tables come from the name map entries of the S8 storage map.
type Entry = { prismaModel: string; sourceMap: string; sidecarOf?: string; columns: string[] };
const nameMap = JSON.parse(
  readFileSync(new URL('../docs/odoo-name-map.json', import.meta.url), 'utf8'),
) as { models: Record<string, Entry> };
const s8 = Object.values(nameMap.models).filter(
  (entry) => entry.sourceMap === 'schema-website-marketing-events-map.md',
);
const sidecars = s8.filter((entry) => entry.sidecarOf).map((entry) => entry.prismaModel);
const ownTables = s8.filter((entry) => !entry.sidecarOf);
const idTables = ownTables.filter((e) => e.columns.includes('id')).map((e) => e.prismaModel);
const linkTables = ownTables.filter((e) => !e.columns.includes('id')).map((e) => e.prismaModel);

// Odoo tables that stay unported: tier 10 and above addons (migration directory names sort as text). No S8 table is
// tax-blocked, FK-dependent on a blocked table or absent from the live capture. They are listed and checked as absent.
const pascal = (name: string) =>
  name
    .split(/[._]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
const deferred = [
  'blog_blog',
  'blog_post',
  'blog_post_blog_tag_rel',
  'blog_tag',
  'blog_tag_category',
  'crm_iap_lead_industry_crm_reveal_rule_rel',
  'crm_iap_lead_role_crm_reveal_rule_rel',
  'crm_lead_declined_partner',
  'crm_reveal_rule',
  'crm_reveal_rule_crm_tag_rel',
  'crm_reveal_rule_res_country_rel',
  'crm_reveal_rule_res_country_state_rel',
  'crm_reveal_view',
  'delivery_carrier_stock_warehouse_rel',
  'event_allowed_track_tags_rel',
  'event_booth_registration',
  'event_quiz',
  'event_quiz_answer',
  'event_quiz_question',
  'event_sponsor',
  'event_sponsor_type',
  'event_track',
  'event_track_event_track_tag_rel',
  'event_track_location',
  'event_track_stage',
  'event_track_tag',
  'event_track_tag_category',
  'event_track_tags_rel',
  'event_track_visitor',
  'forum_forum',
  'forum_post',
  'forum_post_comment',
  'forum_post_follower_rel',
  'forum_post_reason',
  'forum_post_res_users_rel',
  'forum_post_vote',
  'forum_tag',
  'forum_tag_follower_rel',
  'forum_tag_rel',
  'ir_attachment_pos_config_rel',
  'pos_config_pos_self_order_custom_link_rel',
  'pos_config_res_lang_rel',
  'pos_self_order_background_rels',
  'pos_self_order_custom_link',
  'product_accessory_rel',
  'product_alternative_rel',
  'product_attribute_category',
  'product_feed',
  'product_feed_product_public_category_rel',
  'product_image',
  'product_image_attribute_value_rel',
  'product_product_image_rel',
  'product_public_category',
  'product_public_category_product_template_rel',
  'product_public_category_website_rel',
  'product_ribbon',
  'product_stock_notification_rel',
  'product_wishlist',
  'rel_slide_tag',
  'rel_upload_groups',
  'res_groups_slide_channel_rel',
  'res_partner_activation',
  'res_partner_res_partner_tag_rel',
  'res_partner_tag',
  'sale_order_disabled_auto_rewards_rel',
  'slide_answer',
  'slide_channel',
  'slide_channel_partner',
  'slide_channel_prerequisite_slide_channel_rel',
  'slide_channel_tag',
  'slide_channel_tag_group',
  'slide_channel_tag_rel',
  'slide_embed',
  'slide_question',
  'slide_slide',
  'slide_slide_partner',
  'slide_slide_resource',
  'slide_tag',
  'uom_uom_website_rel',
  'website_checkout_step',
  'website_event_menu',
  'website_extra_step_category_rel',
  'website_sale_extra_field',
  'withdrawal_request',
];

test('slice S8 table counts match the storage map', () => {
  expect(idTables.length).toBe(54);
  expect(linkTables.length).toBe(22);
  expect(sidecars.length).toBe(44);
  expect(deferred.length).toBe(84);
});

test('slice S8 tables exist, ids are identity and no timestamp is naive', async () => {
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

test('deferred tables are not created', async () => {
  await inRolledBackTransaction(async (client) => {
    const names = deferred.flatMap((t) => [t, pascal(t)]);
    const found = await client.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = current_schema() AND table_name = ANY($1)`,
      [names],
    );
    expect(found.rows).toEqual([]);
  });
});

test('the CHECK constraints copied from Odoo and the closed selection CHECKs exist', async () => {
  await inRolledBackTransaction(async (client) => {
    const expected = [
      'event_question__check_default_question_is_reusable',
      'event_registration_answer__value_check',
      'mailing_mailing__email_from',
      'mailing_mailing__percentage_valid',
      'mailing_trace__check_res_id_is_set',
      'survey_question__is_time_limited_have_time_limit',
      'survey_question__positive_answer_score',
      'survey_question__positive_len_max',
      'survey_question__positive_len_min',
      'survey_question__scale',
      'survey_question__scored_date_have_answers',
      'survey_question__scored_datetime_have_answers',
      'survey_question__validation_date',
      'survey_question__validation_datetime',
      'survey_question__validation_float',
      'survey_question__validation_length',
      'survey_question_answer__value_not_empty',
      'survey_survey__attempts_limit_check',
      'survey_survey__certification_check',
      'survey_survey__scoring_success_min_check',
      'survey_survey__session_speed_rating_has_time_limit',
      'survey_survey__time_limit_check',
    ];
    const found = (
      await client.query<{ conname: string }>(
        `SELECT conname FROM pg_constraint WHERE contype = 'c' AND conname = ANY($1) ORDER BY conname`,
        [expected],
      )
    ).rows.map((row) => row.conname);
    expect(found).toEqual([...expected].sort());
    const selections = ['EventEvent_kanban_state_check', 'SurveySurvey_access_mode_check'];
    const foundSelections = (
      await client.query<{ conname: string }>(
        `SELECT conname FROM pg_constraint WHERE contype = 'c' AND conname = ANY($1) ORDER BY conname`,
        [selections],
      )
    ).rows.map((row) => row.conname);
    expect(foundSelections).toEqual([...selections].sort());
  });
});

test('the unique keys copied from Odoo exist', async () => {
  await inRolledBackTransaction(async (client) => {
    const expected = [
      'card_campaign_tag__name_uniq',
      'card_card__campaign_record_lang_unique',
      'event_lead_request__uniq_event',
      'event_registration__barcode_event_uniq',
      'link_tracker_code__code',
      'mailing_subscription__unique_contact_list',
      'survey_survey__access_token_unique',
      'survey_survey__badge_uniq',
      'survey_survey__session_code_unique',
      'survey_user_input__unique_token',
      'website_controller_page__unique_name_slugified',
      'website_visitor__access_token_unique',
    ];
    const found = (
      await client.query<{ indexname: string }>(
        `SELECT indexname FROM pg_indexes WHERE schemaname = current_schema() AND indexname = ANY($1) ORDER BY indexname`,
        [expected],
      )
    ).rows.map((row) => row.indexname);
    expect(found).toEqual([...expected].sort());
  });
});

test('unique keys and CHECKs of the new tables hold', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedBase(client);
    await client.query(`
      INSERT INTO "CardCampaignTag" (id, name) OVERRIDING SYSTEM VALUE VALUES (1, 'Summer');
      INSERT INTO "LinkTracker" (id, url) OVERRIDING SYSTEM VALUE VALUES (1, 'https://example.com');
      INSERT INTO "LinkTrackerCode" (code, link_id) VALUES ('abc', 1);
    `);
    const state = (sql: string) => sqlState(client, sql);
    expect(await state(`INSERT INTO "CardCampaignTag" (name) VALUES ('Summer')`)).toBe('23505');
    expect(await state(`INSERT INTO "LinkTrackerCode" (code, link_id) VALUES ('abc', 1)`)).toBe(
      '23505',
    );
    const survey = `INSERT INTO "SurveySurvey" (title, access_mode, questions_layout, questions_selection, scoring_type, survey_type`;
    expect(
      await state(
        `${survey}, certification) VALUES ('{"en_US":"S"}', 'public', 'one_page', 'all', 'no_scoring', 'survey', TRUE)`,
      ),
    ).toBe('23514');
    expect(
      await state(
        `${survey}, scoring_success_min) VALUES ('{"en_US":"S"}', 'public', 'one_page', 'all', 'scoring_with_answers', 'survey', 101)`,
      ),
    ).toBe('23514');
    expect(
      await state(
        `INSERT INTO "SurveyQuestion" (title, question_type, validation_length_min) VALUES ('{"en_US":"Q"}', 'text_box', -1)`,
      ),
    ).toBe('23514');
    expect(
      await state(
        `INSERT INTO "EventQuestion" (title, question_type, is_default, is_reusable) VALUES ('{"en_US":"Q"}', 'text_box', TRUE, FALSE)`,
      ),
    ).toBe('23514');
  });
});

test('sidecars follow their owner', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedBase(client);
    await client.query(`
      INSERT INTO "Partner" (id, name) OVERRIDING SYSTEM VALUE VALUES (3, 'Other');
      INSERT INTO "Company" (id, name, partner_id, currency_id) OVERRIDING SYSTEM VALUE VALUES (3, 'Other', 3, 1);
      INSERT INTO "CompanySocialMedia" (company_id) VALUES (3);
    `);
    await client.query(`DELETE FROM "Company" WHERE id = 3`);
    expect(
      (await client.query(`SELECT count(*)::int AS n FROM "CompanySocialMedia"`)).rows[0],
    ).toEqual({
      n: 0,
    });
  });
});
