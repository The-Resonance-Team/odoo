# Website, marketing and events storage map (slice S8)

> **Update:** the rule `rule:prisma:no-runtime-statutory-config` does not apply to this repository, so the "tax-blocked" tables and columns below are no longer blocked ([ADR 0010](../../../docs/adr/0010-odoo-shaped-tax-storage.md)). They are not yet ported; the text below is the historical record.

Slice S8 of the port stack: `link_tracker`, `event`, `mass_mailing`, `survey`, `website`, `event_booth`, `event_crm`,
`event_product`, `marketing_card` and the small addons that extend them, up to tier 9. It stores data only. It does not
render pages, send mailings, track clicks, score surveys or sell tickets. A mapped field does not establish import
support or Odoo behavior parity.

## Evidence profile

- Source: `odoo-old` (Odoo 20, commit `67611077d3eee3553491e6e6a8afe5d538dbeb7b`), read with the Python AST:
  `addons/link_tracker`, `event`, `mass_mailing`, `survey`, `website`, `event_booth`, `event_crm`, `event_product`,
  `marketing_card` and the sidecar addons listed below.
- Live columns: `packages/pkg-db/docs/evidence/odoo20-capture/c2-columns.csv`. Column set, nullability and storage type of every
  ported column come from it.
- Scope: S8 rows of `05-addon-order.csv` (local workflow notes, not committed). Addons at tier 10 and above are deferred (below).
- Not verified: no reference database was built for this slice, so constraint and index names are not compared with a
  real Odoo catalog.

## Ported (76 tables, 44 sidecars)

Column counts include `id` and the audit pair for tables with an `id`, and exclude the key column for sidecars. No column
was added in place to an existing table: columns that S8 addons declare on existing tables (`res_company`, `res_partner`,
`ir_attachment`, `ir_ui_view`, `crm_lead`, `mail_mail`, `utm_campaign` and others) are sidecars (ADR 0006).

| Odoo model or table | Rewrite model | Addon (tier) | Kind |
| --- | --- | --- | --- |
| `res_company` | `CompanySocialMedia` | social_media (1) | Sidecar, 8 columns |
| `link.tracker` | `LinkTracker` | link_tracker (5) | Table with an `id`, 10 columns |
| `link.tracker.click` | `LinkTrackerClick` | link_tracker (5) | Table with an `id`, 7 columns |
| `link.tracker.code` | `LinkTrackerCode` | link_tracker (5) | Table with an `id`, 5 columns |
| `digest_digest` | `DigestDigestEvent` | event (8) | Sidecar, 1 columns |
| `event.event` | `EventEvent` | event (8) | Table with an `id`, 26 columns |
| `event.event.ticket` | `EventEventTicket` | event (8) | Table with an `id`, 15 columns |
| `event.mail` | `EventMail` | event (8) | Table with an `id`, 14 columns |
| `event.mail.registration` | `EventMailRegistration` | event (8) | Table with an `id`, 7 columns |
| `event.mail.slot` | `EventMailSlot` | event (8) | Table with an `id`, 9 columns |
| `event.question` | `EventQuestion` | event (8) | Table with an `id`, 11 columns |
| `event.question.answer` | `EventQuestionAnswer` | event (8) | Table with an `id`, 6 columns |
| `event.registration` | `EventRegistration` | event (8) | Table with an `id`, 22 columns |
| `event.registration.answer` | `EventRegistrationAnswer` | event (8) | Table with an `id`, 7 columns |
| `event.slot` | `EventSlot` | event (8) | Table with an `id`, 10 columns |
| `event.stage` | `EventStage` | event (8) | Table with an `id`, 8 columns |
| `event.tag` | `EventTag` | event (8) | Table with an `id`, 8 columns |
| `event.tag.category` | `EventTagCategory` | event (8) | Table with an `id`, 5 columns |
| `event.type` | `EventType` | event (8) | Table with an `id`, 10 columns |
| `event.type.mail` | `EventTypeMail` | event (8) | Table with an `id`, 8 columns |
| `event.type.ticket` | `EventTypeTicket` | event (8) | Table with an `id`, 9 columns |
| `event_event_event_question_rel` | `EventEventEventQuestion` | event (8) | Relation table, 2 columns |
| `event_event_event_tag_rel` | `EventEventEventTag` | event (8) | Relation table, 2 columns |
| `event_question_event_type_rel` | `EventQuestionEventType` | event (8) | Relation table, 2 columns |
| `event_tag_event_type_rel` | `EventTagEventType` | event (8) | Relation table, 2 columns |
| `link_tracker` | `LinkTrackerMassMailing` | mass_mailing (8) | Sidecar, 1 columns |
| `link_tracker_click` | `LinkTrackerClickMassMailing` | mass_mailing (8) | Sidecar, 2 columns |
| `mail_blacklist` | `MailBlacklistMassMailing` | mass_mailing (8) | Sidecar, 1 columns |
| `mail_mail` | `MailMailMassMailing` | mass_mailing (8) | Sidecar, 1 columns |
| `mail_mass_mailing_filter_rel` | `MailMassMailingFilter` | mass_mailing (8) | Relation table, 2 columns |
| `mail_mass_mailing_list_rel` | `MailMassMailingList` | mass_mailing (8) | Relation table, 2 columns |
| `mailing.contact` | `MailingContact` | mass_mailing (8) | Table with an `id`, 13 columns |
| `mailing.filter` | `MailingFilter` | mass_mailing (8) | Table with an `id`, 8 columns |
| `mailing.list` | `MailingList` | mass_mailing (8) | Table with an `id`, 7 columns |
| `mailing.mailing` | `MailingMailing` | mass_mailing (8) | Table with an `id`, 32 columns |
| `mailing.subscription` | `MailingSubscription` | mass_mailing (8) | Table with an `id`, 8 columns |
| `mailing.subscription.optout` | `MailingSubscriptionOptout` | mass_mailing (8) | Table with an `id`, 6 columns |
| `mailing.trace` | `MailingTrace` | mass_mailing (8) | Table with an `id`, 20 columns |
| `mailing_contact_res_partner_category_rel` | `MailingContactResPartnerCategory` | mass_mailing (8) | Relation table, 2 columns |
| `mass_mailing_ir_attachments_rel` | `MassMailingIrAttachments` | mass_mailing (8) | Relation table, 2 columns |
| `utm_campaign` | `UtmCampaignMassMailing` | mass_mailing (8) | Sidecar, 4 columns |
| `digest_digest` | `DigestDigestSurvey` | survey (8) | Sidecar, 2 columns |
| `gamification_badge` | `GamificationBadgeSurvey` | survey (8) | Sidecar, 1 columns |
| `res_lang_survey_survey_rel` | `ResLangSurveySurvey` | survey (8) | Relation table, 2 columns |
| `res_users_survey_survey_rel` | `ResUsersSurveySurvey` | survey (8) | Relation table, 2 columns |
| `survey.question` | `SurveyQuestion` | survey (8) | Table with an `id`, 43 columns |
| `survey.question.answer` | `SurveyQuestionAnswer` | survey (8) | Table with an `id`, 10 columns |
| `survey.survey` | `SurveySurvey` | survey (8) | Table with an `id`, 37 columns |
| `survey.user_input` | `SurveyUserInput` | survey (8) | Table with an `id`, 21 columns |
| `survey.user_input.line` | `SurveyUserInputLine` | survey (8) | Table with an `id`, 19 columns |
| `survey_question_survey_question_answer_rel` | `SurveyQuestionSurveyQuestionAnswer` | survey (8) | Relation table, 2 columns |
| `survey_question_survey_user_input_rel` | `SurveyQuestionSurveyUserInput` | survey (8) | Relation table, 2 columns |
| `digest_digest` | `DigestDigestWebsite` | website (8) | Sidecar, 2 columns |
| `event_event` | `EventEventWebsite` | website (8) | Sidecar, 14 columns |
| `event_tag` | `EventTagWebsite` | website (8) | Sidecar, 4 columns |
| `event_tag_category` | `EventTagCategoryWebsite` | website (8) | Sidecar, 4 columns |
| `ir_act_server` | `ActionServerWebsite` | website (8) | Sidecar, 2 columns |
| `ir_asset` | `AssetWebsite` | website (8) | Sidecar, 3 columns |
| `ir_attachment` | `AttachmentWebsite` | website (8) | Sidecar, 3 columns |
| `ir_model` | `ModelMetadataWebsite` | website (8) | Sidecar, 4 columns |
| `ir_model_fields` | `ModelFieldMetadataWebsite` | website (8) | Sidecar, 1 columns |
| `ir_ui_view` | `ViewWebsite` | website (8) | Sidecar, 5 columns |
| `res_company` | `CompanyWebsite` | website (8) | Sidecar, 1 columns |
| `res_groups_website_menu_rel` | `ResGroupsWebsiteMenu` | website (8) | Relation table, 2 columns |
| `res_users` | `UserWebsite` | website (8) | Sidecar, 1 columns |
| `theme.ir.asset` | `ThemeIrAsset` | website (8) | Table with an `id`, 11 columns |
| `theme.ir.attachment` | `ThemeIrAttachment` | website (8) | Table with an `id`, 6 columns |
| `theme.ir.ui.view` | `ThemeIrUiView` | website (8) | Table with an `id`, 13 columns |
| `theme.website.menu` | `ThemeWebsiteMenu` | website (8) | Table with an `id`, 12 columns |
| `theme.website.page` | `ThemeWebsitePage` | website (8) | Table with an `id`, 17 columns |
| `website` | `WebsiteWebsite` | website (8) | Sidecar, 27 columns |
| `website.configurator.feature` | `WebsiteConfiguratorFeature` | website (8) | Table with an `id`, 15 columns |
| `website.controller.page` | `WebsiteControllerPage` | website (8) | Table with an `id`, 13 columns |
| `website.menu` | `WebsiteMenu` | website (8) | Table with an `id`, 15 columns |
| `website.page` | `WebsitePage` | website (8) | Table with an `id`, 23 columns |
| `website.rewrite` | `WebsiteRewrite` | website (8) | Table with an `id`, 11 columns |
| `website.route` | `WebsiteRoute` | website (8) | Table with an `id`, 4 columns |
| `website.snippet.filter` | `WebsiteSnippetFilter` | website (8) | Table with an `id`, 13 columns |
| `website.track` | `WebsiteTrack` | website (8) | Table with an `id`, 5 columns |
| `website.visitor` | `WebsiteVisitor` | website (8) | Table with an `id`, 11 columns |
| `website_lang_rel` | `WebsiteLang` | website (8) | Relation table, 2 columns |
| `event.booth` | `EventBooth` | event_booth (9) | Table with an `id`, 12 columns |
| `event.booth.category` | `EventBoothCategory` | event_booth (9) | Table with an `id`, 7 columns |
| `event.type.booth` | `EventTypeBooth` | event_booth (9) | Table with an `id`, 6 columns |
| `crm_lead` | `CrmLeadEventCrm` | event_crm (9) | Sidecar, 2 columns |
| `crm_lead_event_registration_rel` | `CrmLeadEventRegistration` | event_crm (9) | Relation table, 2 columns |
| `crm_tag_event_lead_rule_rel` | `CrmTagEventLeadRule` | event_crm (9) | Relation table, 2 columns |
| `event.lead.request` | `EventLeadRequest` | event_crm (9) | Table with an `id`, 3 columns |
| `event.lead.rule` | `EventLeadRule` | event_crm (9) | Table with an `id`, 13 columns |
| `event_lead_request_event_lead_rule_rel` | `EventLeadRequestEventLeadRule` | event_crm (9) | Relation table, 2 columns |
| `event_lead_rule_event_type_rel` | `EventLeadRuleEventType` | event_crm (9) | Relation table, 2 columns |
| `event_event_ticket` | `EventEventTicketEventProduct` | event_product (9) | Sidecar, 2 columns |
| `event_event_ticket_product_product_rel` | `EventEventTicketProductProduct` | event_product (9) | Relation table, 2 columns |
| `event_registration` | `EventRegistrationEventProduct` | event_product (9) | Sidecar, 1 columns |
| `event_type_ticket` | `EventTypeTicketEventProduct` | event_product (9) | Sidecar, 2 columns |
| `event_type_ticket_product_product_rel` | `EventTypeTicketProductProduct` | event_product (9) | Relation table, 2 columns |
| `mail_message` | `MailMessageMailTrackingMassMailing` | mail_tracking_mass_mailing (9) | Sidecar, 1 columns |
| `card.campaign` | `CardCampaign` | marketing_card (9) | Table with an `id`, 37 columns |
| `card.campaign.tag` | `CardCampaignTag` | marketing_card (9) | Table with an `id`, 5 columns |
| `card.card` | `CardCard` | marketing_card (9) | Table with an `id`, 9 columns |
| `card.template` | `CardTemplate` | marketing_card (9) | Table with an `id`, 9 columns |
| `card_campaign_card_campaign_tag_rel` | `CardCampaignCardCampaignTag` | marketing_card (9) | Relation table, 2 columns |
| `mailing_mailing` | `MailingMailingMarketingCard` | marketing_card (9) | Sidecar, 2 columns |
| `utm_campaign` | `UtmCampaignMassMailingCrm` | mass_mailing_crm (9) | Sidecar, 1 columns |
| `mailing_contact` | `MailingContactMassMailingSms` | mass_mailing_sms (9) | Sidecar, 1 columns |
| `mailing_mailing` | `MailingMailingMassMailingSms` | mass_mailing_sms (9) | Sidecar, 4 columns |
| `mailing_trace` | `MailingTraceMassMailingSms` | mass_mailing_sms (9) | Sidecar, 3 columns |
| `sms_sms` | `SmsSmsMassMailingSms` | mass_mailing_sms (9) | Sidecar, 1 columns |
| `sms_tracker` | `SmsTrackerMassMailingSms` | mass_mailing_sms (9) | Sidecar, 1 columns |
| `utm_campaign` | `UtmCampaignMassMailingSms` | mass_mailing_sms (9) | Sidecar, 1 columns |
| `survey_question_answer` | `SurveyQuestionAnswerSurveyCrm` | survey_crm (9) | Sidecar, 1 columns |
| `survey_survey` | `SurveySurveySurveyCrm` | survey_crm (9) | Sidecar, 2 columns |
| `survey_user_input` | `SurveyUserInputSurveyCrm` | survey_crm (9) | Sidecar, 1 columns |
| `website` | `WebsiteWebsiteAddressAutocomplete` | website_address_autocomplete (9) | Sidecar, 1 columns |
| `crm_lead_website_visitor_rel` | `CrmLeadWebsiteVisitor` | website_crm (9) | Relation table, 2 columns |
| `website` | `WebsiteWebsiteCrm` | website_crm (9) | Sidecar, 2 columns |
| `discuss_channel` | `DiscussChannelWebsiteLivechat` | website_livechat (9) | Sidecar, 2 columns |
| `website` | `WebsiteWebsiteLivechat` | website_livechat (9) | Sidecar, 1 columns |
| `res_partner` | `PartnerWebsitePartner` | website_partner (9) | Sidecar, 3 columns |
| `project_task` | `ProjectTaskWebsiteProject` | website_project (9) | Sidecar, 2 columns |

## Historical scope and current omissions

### Historical tier-10+ deferral inventory (84 tables)

Update (S11): migration tiers are zero-padded (`t01_`, `t10_`), resolving the ordering problem. Later-family maps and `docs/DIFF.md` record which items were ported and which remain deferred.

Historical deferral from S8: migration ordering was resolved in S11 with zero-padded directories. Later families ported
some of this scope; this inventory records the original 656 report rows. `website_sale`,
`website_slides`, `website_forum`, `website_blog`, `website_event_track`, `event_sale` and `pos_self_order` are part of this
historical S8 inventory. S19-S20 document later schema ports; remaining omissions are tracked in `docs/DIFF.md` and are
not waiting on tier-ordering work.

| Addon (tier) | Tables |
| --- | --- |
| website_blog (10) | `blog_blog`, `blog_post`, `blog_post_blog_tag_rel`, `blog_tag`, `blog_tag_category` |
| website_event (10) | `website_event_menu` |
| pos_self_order (11) | `ir_attachment_pos_config_rel`, `pos_config_pos_self_order_custom_link_rel`, `pos_config_res_lang_rel`, `pos_self_order_background_rels`, `pos_self_order_custom_link` |
| website_crm_iap_reveal (11) | `crm_iap_lead_industry_crm_reveal_rule_rel`, `crm_iap_lead_role_crm_reveal_rule_rel`, `crm_reveal_rule`, `crm_reveal_rule_crm_tag_rel`, `crm_reveal_rule_res_country_rel`, `crm_reveal_rule_res_country_state_rel`, `crm_reveal_view` |
| website_event_exhibitor (11) | `event_sponsor`, `event_sponsor_type` |
| website_event_track (11) | `event_allowed_track_tags_rel`, `event_track`, `event_track_event_track_tag_rel`, `event_track_location`, `event_track_stage`, `event_track_tag`, `event_track_tag_category`, `event_track_tags_rel`, `event_track_visitor` |
| website_forum (11) | `forum_forum`, `forum_post`, `forum_post_comment`, `forum_post_follower_rel`, `forum_post_reason`, `forum_post_res_users_rel`, `forum_post_vote`, `forum_tag`, `forum_tag_follower_rel`, `forum_tag_rel` |
| website_slides (11) | `rel_slide_tag`, `rel_upload_groups`, `res_groups_slide_channel_rel`, `slide_answer`, `slide_channel`, `slide_channel_partner`, `slide_channel_prerequisite_slide_channel_rel`, `slide_channel_tag`, `slide_channel_tag_group`, `slide_channel_tag_rel`, `slide_embed`, `slide_question`, `slide_slide`, `slide_slide_partner`, `slide_slide_resource`, `slide_tag` |
| website_event_track_quiz (12) | `event_quiz`, `event_quiz_answer`, `event_quiz_question` |
| website_sale (12) | `product_accessory_rel`, `product_alternative_rel`, `product_attribute_category`, `product_feed`, `product_feed_product_public_category_rel`, `product_image`, `product_image_attribute_value_rel`, `product_product_image_rel`, `product_public_category`, `product_public_category_product_template_rel`, `product_public_category_website_rel`, `product_ribbon`, `product_stock_notification_rel`, `product_wishlist`, `uom_uom_website_rel`, `website_checkout_step`, `website_extra_step_category_rel`, `website_sale_extra_field`, `withdrawal_request` |
| event_booth_sale (13) | `event_booth_registration` |
| website_crm_partner_assign (13) | `crm_lead_declined_partner`, `res_partner_activation` |
| website_sale_loyalty (13) | `sale_order_disabled_auto_rewards_rel` |
| website_customer (14) | `res_partner_res_partner_tag_rel`, `res_partner_tag` |
| website_sale_collect (14) | `delivery_carrier_stock_warehouse_rel` |

Tableless addons also appeared in this S8 deferral inventory; later-family maps and `docs/DIFF.md` record current port status: `event_crm_sale`, `event_sale`, `hr_recruitment_survey`, `hr_skills_event`, `hr_skills_slides`, `hr_skills_survey`, `marketing_card_event`, `mass_mailing_crm_sms`, `mass_mailing_event_sms`, `mass_mailing_event_track`, `mass_mailing_event_track_sms`, `mass_mailing_sale`, `mass_mailing_sale_sms`, `mass_mailing_slides`, `pos_event`, `pos_event_sale`, `pos_online_payment_self_order`, `pos_self_order_bancontact_pay`, `pos_self_order_event`, `pos_self_order_pine_labs`, `pos_self_order_qfpay`, `pos_self_order_razorpay`, `pos_self_order_sale`, `pos_self_order_sms`, `spreadsheet_dashboard_event_sale`, `spreadsheet_dashboard_website_sale`, `spreadsheet_dashboard_website_sale_slides`, `website_crm_livechat`, `website_crm_sms`, `website_event_booth`, `website_event_booth_exhibitor`, `website_event_booth_sale`, `website_event_booth_sale_exhibitor`, `website_event_crm`, `website_event_sale`, `website_event_track_live`, `website_event_track_live_quiz`, `website_google_map`, `website_hr_recruitment`, `website_hr_recruitment_livechat`, `website_mass_mailing_event`, `website_mass_mailing_sms`, `website_partnership`, `website_payment`, `website_profile`, `website_sale_gelato`, `website_sale_mass_mailing`, `website_sale_mrp`, `website_sale_project`, `website_sale_slides`, `website_sale_stock`, `website_slides_forum`, `website_slides_survey`, `website_timesheet`.

### Tax-blocked tables and FK-dependent join tables (0)

The tax-configuration rule text was not found, so the rule is not guessed. No S8 table is blocked and no S8 table has a
foreign key to a blocked table. `website_sale` and `event_sale` columns on `sale_order`, `account_move` and
`product_pricelist` belong to deferred addons.

### Listed by the report, absent from the live capture (0)

None.

### Other columns not ported or stored under another name

- Columns of S8 tables declared by addons outside the original S8 scope (`website_sale`, `website_slides`, `event_sale`
  and others): later families ported some; current omissions are listed in `docs/DIFF.md`. Tier ordering is resolved.
- Columns that are not stored (computed, related or mixin bookkeeping such as `activity_*`, `message_*`,
  `display_name`) have no column in the capture and are not ported.
- `create_uid` of `survey_user_input` ("Created by") and `mailing_filter` ("Saved by"): not stored, as in earlier slices
  (no `create_uid`/`write_uid`). Who owns the row is lost; see `s8/decisions.md`.
- Trigram index of `event_registration.name`: not ported (no `pg_trgm`, S4 decision 9).
- `res_users` unique key `(login, website_id)` declared by `website`: not ported. The `website` columns of `res_users`
  are in a sidecar keyed by the user, so the key cannot span `login`.

## Constraints

- 116 new CHECKs: closed selections, `jsonb` object checks on translated columns, and 22 copied from
  `models.Constraint` (see `s8/overrides.py` (local workflow notes, not committed), `CHECK_SQL`).
- 12 unique keys copied from `models.Constraint` (`event_registration.barcode`, `link_tracker_code.code`,
  `mailing_subscription (contact_id, list_id)`, three on `survey_survey`, `survey_user_input.access_token`,
  `website_controller_page.name_slugified`, `website_visitor.access_token`, `event_lead_request.event_id`,
  `card_card (campaign_id, lang, res_id)`, `card_campaign_tag.name`).
- No explicit index beyond foreign key indexes.
- `@api.constrains` rules are not ported.

> Q4 update: trigram indexes named in this map are now ported (`t00_base__pg_trgm` and `*__trigram_indexes`); see `docs/DIFF.md` "Port stack: Q4".
