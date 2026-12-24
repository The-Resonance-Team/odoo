# Mass mailing

## Scope

Odoo 20 `mass_mailing` (Email Marketing) designs, sends and tracks mailings on
top of `mail`, `utm`, `link_tracker`, `contacts`, `html_builder` and `digest`.
This slice ports its pure, database-free behavior into
`packages/addon-mass-mailing`: one root entry point,
`packages/addon-mass-mailing/index.ts`, and private implementation in `lib/`.
Tests import only the root entry point.

`addon-mass-mailing` sits in Tier 1 of `.dependency-cruiser.cjs`. Every port
takes plain values and the package imports no other addon, so Odoo's own module
dependencies (`mail`, `utm`, `link_tracker`) do not create package imports.

Out of scope for the whole addon: views and QWeb templates, SCSS and other
assets, controllers and HTTP routes, i18n, security and data XML, the
`mail`/`utm`/`link_tracker` internals themselves, and ORM/DML (create, write,
unlink, searches, mail sending, cron triggers).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/mass_mailing/` unless stated otherwise). Line numbers
are that checkout's.

Status legend, per method:

- **Ported, verified** - the pure body is in the package and a test in
  `packages/addon-mass-mailing/tests/` asserts it. No differential run against
  a live Odoo is included.
- **Ported** - the pure body is in the package but no Odoo test covers it.
- **Gap** - not ported; the recordset, database or browser work stays with the
  caller.
- **Out of scope** - storage, views, assets or ORM plumbing.

## Method mapping

### `mailing.mailing` (`models/mailing.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| fields, `_order`, `_rec_name` | `78-242` | `MAILING_TYPE_SELECTION`, `MAILING_STATE_SELECTION`, `MAILING_STATE_ORDER`, `REPLY_TO_MODE_SELECTION` | **Out of scope**: ORM fields. The selection maps and the state ORDER BY ranks are ported (`tests/fields.test.ts`); the field defaults (active, schedule_type now, state draft, ab_testing_pc 10, ...) are documented there. |
| `default_get` | `53-71` | `computeCalendarDateDefaults`, `computeDefaultContactListIds` | **Ported, verified** (`tests/mailing-model.test.ts`): a future calendar date schedules, and a single mailing list is preselected. The `super()` values and the `fields` request are inputs. |
| `_get_default_mail_server_id` | `74-76` | none | **Gap**: `ir.config_parameter` lookup and `ir.mail_server` browse. |
| `_check_is_template_mailing_type` | `245-248` | `isTemplateMailingTypeValid` | **Ported, verified** (`tests/mailing-model.test.ts`): templates are email only. |
| `_order_field_to_sql` | `250-267` | `MAILING_STATE_ORDER` | **Ported, verified** for the rank map (`tests/fields.test.ts`); the SQL CASE construction is a **Gap**. |
| `_check_mailing_filter_model` | `269-278` | `mailingFiltersMatchModel` | **Ported, verified** (`tests/domain.test.ts`). The ValidationError raise stays with the caller. |
| `_compute_ab_testing_is_winner_mailing` | `281-283` | `computeAbTestingIsWinnerMailing` | **Ported, verified** (`tests/mailing-model.test.ts`). |
| `_compute_email_from` | `286-301` | `computeEmailFrom` | **Ported, verified** (`tests/mailing-model.test.ts`): the whole decision tree with a `_match_from_filter` predicate input. Mail server records are the caller's. |
| `_compute_total` | `303-308` | `computeTotal` | **Ported, verified** (`tests/ab-testing.test.ts`). The search_count is the caller's. |
| `_compute_clicks_ratio` | `310-322` | `computeClicksRatio` | **Ported, verified** (`tests/statistics.test.ts`) for the ratio; the SQL grouping is a **Gap**. |
| `_compute_statistics` | `324-369` | `computeMailingStatistics` | **Ported, verified** (`tests/statistics.test.ts`), including the A/B ratios 66.67 and 50 asserted by `tests/test_mailing_ab_testing.py:38-97`. The `_read_group` is the caller's. |
| `_compute_next_departure` | `370-391` | `computeNextDeparture` | **Ported, verified** (`tests/schedule.test.ts`), including the past-departure case of `tests/test_mailing_mailing_schedule_date.py:18-112`. |
| `_compute_link_trackers_count` | `393-402` | none | **Gap**: `link.tracker` read_group. |
| `_compute_warning_message` | `404-414` | `computeWarningMessage`, `EMAIL_FROM_WARNING` | **Ported, verified** (`tests/mailing-model.test.ts`). |
| `_compute_medium_id` | `417-420` | `computeMediumIdXmlId` | **Ported, verified** (`tests/mailing-model.test.ts`): the xml id to resolve, or null. `_utm_ref` resolution is a **Gap** (see `docs/diff/utm.md`). |
| `_compute_source_id` | `423-426` | `computeSourceIdXmlId` | **Ported, verified** (`tests/mailing-model.test.ts`); resolution is a **Gap**. |
| `_compute_reply_to_mode` | `429-440` | `computeReplyToMode` | **Ported, verified** (`tests/mailing-model.test.ts`), matching `tests/test_mailing_internals.py:191-236`. |
| `_compute_reply_to` | `442-448` | `computeReplyTo` | **Ported, verified** (`tests/mailing-model.test.ts`). |
| `_compute_mailing_model_real` | `450-452` | `computeMailingModelReal` | **Ported, verified** (`tests/mailing-model.test.ts`). |
| `_compute_mailing_model_id` | `454-457` | none | **Gap**: default to `mass_mailing.model_mailing_list` through `env.ref`. |
| `_compute_mailing_on_mailing_list` | `459-463` | `computeMailingOnMailingList` | **Ported, verified** (`tests/mailing-model.test.ts`). |
| `_compute_mailing_domain` | `465-473` | `computeMailingDomain`, `formatMailingDomain`, `orDomains` | **Ported, verified** (`tests/domain.test.ts`): the filter union, single filter and default branches, matching `tests/test_mailing_internals.py:238-299`. `Domain.OR` is a port of `odoo/orm/domains.py:307-309, 598-752`. The search behind `_get_default_mailing_domain` is the caller's. |
| `_compute_use_exclusion_list` | `475-482` | `computeUseExclusionList` | **Ported, verified** (`tests/mailing-model.test.ts`). |
| `_compute_mailing_filter_ids` | `484-487` | none | **Gap**: resets to `Command.clear()` on model change. |
| `_compute_schedule_date` | `489-493` | `computeScheduleDate` | **Ported, verified** (`tests/schedule.test.ts`). |
| `_compute_calendar_date` | `495-505` | `computeCalendarDate` | **Ported, verified** (`tests/schedule.test.ts`). |
| `_compute_is_body_empty` | `507-509` | `isHtmlEmpty` | **Ported, verified** (`tests/html.test.ts`): port of `odoo/tools/mail.py:532-546`. |
| `_compute_mail_server_available` | `511-514` | none | **Gap**: `ir.config_parameter` boolean. |
| `_compute_render_model` | `516-519` | `computeMailingModelReal` | **Ported, verified** by the same test; the render mixin field is a **Gap**. |
| `_compute_mailing_type_description` | `521-524` | `computeMailingTypeDescription` | **Ported, verified** (`tests/mailing-model.test.ts`). |
| `_compute_ab_testing_description` | `526-534` | none | **Gap**: QWeb rendering of the description. |
| `_compute_is_ab_test_sent` | `536-540` | `computeIsAbTestingSent` | **Ported, verified** (`tests/ab-testing.test.ts`). |
| `_get_ab_testing_description_modifying_fields` | `542-544` | `AB_TESTING_DESCRIPTION_FIELDS` | **Ported, verified** (`tests/ab-testing.test.ts`). |
| `_compute_recipients_count` | `546-560` | `computeRecipientsCount` | **Ported, verified** (`tests/recipients.test.ts`). The search_count and list contact counts are inputs. |
| `create` | `562-577` | none | **Gap**: DML, cron trigger, attachment ownership and inline image conversion. The A/B campaign values it creates are ported by `getDefaultAbTestingCampaignValues`. |
| `write` | `579-599` | none | **Gap**: DML. The A/B campaign validation (a campaign is required while A/B is enabled) is not ported. |
| `_create_ab_testing_utm_campaigns` | `601-607` | `getDefaultAbTestingCampaignValues` | **Ported** for the values; the `utm.campaign` create is a **Gap**. |
| `_fix_attachment_ownership` | `609-612` | none | **Gap**: attachment writes. |
| `copy_data` | `614-626` | none | **Gap**: copy plumbing. |
| `action_duplicate` | `628-638` | none | **Gap**: copy and window action. |
| `action_preview` | `640-656` | none | **Gap**: window action. |
| `action_test` | `658-673` | none | **Gap**: window action. The test subject and recipient parsing are ported (`testMailingSubject`, `parseTestRecipients`). |
| `action_launch` | `675-677` | `planLaunch` | **Ported, verified** (`tests/schedule.test.ts`): the written value. The queue action is a **Gap**. |
| `action_reload` | `679-680` | none | **Out of scope**: no-op. |
| `action_schedule` | `682-688` | `planScheduleAction` | **Ported, verified** (`tests/schedule.test.ts`): future date queues, otherwise the wizard opens. Window action is a **Gap**. |
| `action_put_in_queue` | `690-696` | `computeQueueTriggerDates` | **Ported, verified** (`tests/schedule.test.ts`): one trigger date per mailing. The write and `cron._trigger` are **Gap**. |
| `action_cancel` | `698-699` | `planCancel` | **Ported, verified** (`tests/schedule.test.ts`). |
| `action_retry_failed` | `701-716` | `isRetryableTrace`, `retryFailedTraceDomain` | **Ported, verified** (`tests/traces.test.ts`) for the trace filter and domain. The batched search/unlink is a **Gap**. |
| `action_view_link_trackers` | `718-734` | none | **Gap**: window action. |
| `action_view_traces_scheduled` / `_canceled` / `_failed` / `_process` / `_sent` / `_view_traces` | `736-772` | none | **Gap**: window actions. |
| `_action_view_traces_filtered` | `767-772` | none | **Gap**: action context. |
| `action_view_clicked` / `_opened` / `_replied` / `_bounced` / `_delivered` | `774-787` | `planStatisticsAction` | **Ported, verified** (`tests/traces.test.ts`) for the statistics action decision they delegate to. The window actions are **Gap**. |
| `action_import_mailing_contacts` | `789-801` | none | **Gap**: window action. |
| `action_fetch_templates` | `803-826` | none | **Gap**: search_read, sorting and html emptiness. |
| `action_save_as_template` | `828-845` | none | **Gap**: create and attachment copy. |
| `action_new_mailing_from_template` | `847-870` | none | **Gap**: attachment copy and window action. |
| `action_compare_versions` | `872-886` | none | **Gap**: window action. |
| `action_send_winner_mailing` | `888-913` | `selectAbTestingWinner` | **Ported, verified** (`tests/ab-testing.test.ts`): manual keeps the first, ratios sort the sent siblings, completed and empty sets error. The action and copy are **Gap**. |
| `action_select_as_winner` | `915-926` | none | **Gap**: copy, campaign write and launch. |
| `_get_ab_testing_description_values` | `928-937` | none | **Gap**: QWeb values. |
| `_get_ab_testing_siblings_mailings` | `939-940` | none | **Gap**: recordset filtering. |
| `_get_ab_testing_winner_selection` | `942-949` | `getAbTestingWinnerSelection` | **Ported, verified** (`tests/ab-testing.test.ts`). |
| `_get_default_ab_testing_campaign_values` | `951-962` | `getDefaultAbTestingCampaignValues` | **Ported, verified** (`tests/ab-testing.test.ts`). The translation wrapper is English and the datetime name fallback is a label input. |
| `_get_opt_out_list` | `965-984` | `computeOptOutEmails` | **Ported, verified** (`tests/recipients.test.ts`) for `mailing.list`'s own opt-out computation. The dispatch over `_mailing_get_opt_out_list` is a **Gap**. |
| `_get_link_tracker_values` | `986-999` | `computeLinkTrackerValues` | **Ported, verified** (`tests/recipients.test.ts`). |
| `_get_seen_list` | `1001-1018` | `computeSeenEmails` | **Ported, verified** (`tests/recipients.test.ts`) for the email set. The SQL query and joins are a **Gap**. |
| `_get_seen_list_extra` | `1020-1021` | none | **Out of scope**: empty hook. |
| `_get_mass_mailing_context` | `1023-1027` | `computeMassMailingContext` | **Ported, verified** (`tests/recipients.test.ts`). |
| `_get_recipients` | `1029-1047` | `selectAbTestingRecipients` | **Ported, verified** (`tests/ab-testing.test.ts`): the A/B sampling branch, including the minimum one participant of `tests/test_mailing_ab_testing.py:182-197`. The domain search and random generator are inputs. |
| `_get_recipients_domain` | `1049-1051` | `parseMailingDomain` | **Ported, verified** for the parse (`tests/domain.test.ts`); the Domain wrapper is trivial and not public. |
| `_get_remaining_recipients` | `1053-1062` | `computeRemainingRecipients` | **Ported, verified** (`tests/recipients.test.ts`). The trace search is a **Gap**. |
| `_get_recipient_base_url` | `1064-1072` | `computeRecipientBaseUrl` | **Ported, verified** (`tests/recipients.test.ts`): only a recipient record base URL wins. |
| `_get_unsubscribe_oneclick_url` | `1074-1085` | `computeUnsubscribeOneclickUrl` | **Ported, verified** (`tests/links.test.ts`). The token is an input. |
| `_get_unsubscribe_url` | `1087-1098` | `computeUnsubscribeUrl` | **Ported, verified** (`tests/links.test.ts`). |
| `_get_view_url` | `1100-1111` | `computeViewUrl` | **Ported, verified** (`tests/links.test.ts`). |
| `action_send_mail` | `1113-1114` | none | **Gap**: entry to the send. |
| `_action_send_mail` | `1116-1172` | none | **Gap**: composer creation, sending, commits and state writes. |
| `convert_links` | `1174-1194` | none | **Gap**: `_shorten_links`. The blacklist is captured in the ledger only. |
| `_process_mass_mailing_queue` | `1196-1228` | none | **Gap**: cron loop and KPI report search. |
| `_action_send_statistics` | `1230-1291` | none | **Gap**: mail.mail creation and QWeb rendering. |
| `_prepare_statistics_email_values` | `1293-1359` | none | **Gap**: QWeb, translations and date formatting. |
| `_get_pretty_mailing_type` | `1361-1362` | none | **Out of scope**: a translated constant; the English value is `'Emails'`. |
| `_generate_mailing_report_token` | `1364-1368` | `generateMailingReportToken` | **Ported, verified** (`tests/links.test.ts`): `tools.hmac` is a port of `odoo/tools/misc.py:1797-1827` (repr of `(scope, message)`, SHA-256). |
| `_convert_inline_images_to_urls` | `1373-1441` | `matchInlineImage`, `MSO_COMMENT_RE` | **Gap** for the lxml tree walk and attachment creation; the inline-image regex and MSO comment regex are ported (`tests/html.test.ts`) and `tests/test_mailing_internals.py:36-151` covers the full behavior. |
| `_create_attachments_from_inline_images` | `1443-1501` | none | **Gap**: attachment create, checksums, access tokens. |
| `_get_default_mailing_domain` | `1503-1507` | none | **Gap**: dispatch to the target model hook. The caller's default is `[]` before `repr()`. |
| `_get_image_by_url` | `1509-1542` | none | **Gap**: HTTP fetch and PIL validation. |
| `_parse_mailing_domain` | `1544-1550` | `parseMailingDomain` | **Ported, verified** (`tests/domain.test.ts`). |
| `_generate_mailing_recipient_token` | `1552-1564` | `generateMailingRecipientToken` | **Ported, verified** (`tests/links.test.ts`): SHA-512 over repr of the tuple, database secret as key. |

### `mailing.contact` (`models/mailing_contact.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `default_get` | `29-42` | `computeDefaultSubscriptionCommands` | **Ported, verified** (`tests/contacts.test.ts`): default lists become subscription create commands. |
| `fields_get` | `72-81` | none | **Gap**: hides first/last name searchability. |
| `_search_opt_out` | `83-95` | `planOptOutSearch` | **Ported, verified** (`tests/contacts.test.ts`): only `in` searches, a single context list searches subscriptions, otherwise FALSE. The subselect is a **Gap**. |
| `_compute_name` | `97-102` | `computeName` | **Ported, verified** (`tests/contacts.test.ts`). |
| `_compute_opt_out` | `104-112` | `computeOptOut` | **Ported, verified** (`tests/contacts.test.ts`). |
| `_get_context_active_list_id` | `114-121` | `getContextActiveListId` | **Ported, verified** (`tests/contacts.test.ts`). |
| `_compute_clicks_ratio` | `123-135` | `computeContactClicksRatio` | **Ported, verified** (`tests/statistics.test.ts`) for the ratio; the two read_groups are a **Gap**. |
| `_compute_statistics` | `137-160` | `computeContactStatistics` | **Ported, verified** (`tests/statistics.test.ts`), including the delivered count asserted by `tests/test_mailing_contact.py:49-56`. |
| `create` | `162-223` | `planContactCreate`, `normalizeListIdsCommands` | **Ported, verified** (`tests/contacts.test.ts`): list_ids to subscription commands, default list merge and the both-given error. The ORM create and cache invalidation are **Gap**. |
| `copy` | `225-232` | none | **Gap**: copy plumbing. |
| `name_create` | `234-238` | `parseContactFromEmail` | **Ported, verified** (`tests/import.test.ts`). |
| `add_to_list` | `240-243` | `parseContactFromEmail` | **Ported, verified** for the parse; the create is a **Gap**. |
| `action_import` / `action_add_to_mailing_list` / `action_open_base_import` / `action_view_*` / `get_import_templates` | `245-310` | none | **Gap**: window actions and import templates. |
| `_is_name_split_activated` | `313-316` | none | **Gap**: view lookup. |
| `_creation_message` | `318-328` | none | **Gap**: chatter message. |
| `_from_partners` | `330-385` | `matchingKeys`, `isPartnerCompatible`, `getSortKey`, `selectBestMailingContact` | **Ported, verified** for the matching helpers (`tests/partner-matching.test.ts`); the whole conversion flow (search_fetch, grouping, linking, create) is a **Gap** covered by `tests/test_mailing_contact_to_list.py`. |
| `_matching_keys` | `387-394` | `matchingKeys` | **Ported, verified** (`tests/partner-matching.test.ts`). |
| `_from_partners_get_create_vals` | `429-439` | `fromPartnersGetCreateVals` | **Ported, verified** (`tests/partner-matching.test.ts`). |
| `_from_partners_get_match_unique_field_names` | `441-442` | `getMatchUniqueFieldNames` | **Ported, verified** (`tests/partner-matching.test.ts`). |
| `_get_sort_key` | `444-466` | `getSortKey` | **Ported, verified** (`tests/partner-matching.test.ts`): the five-level priority tuple. |
| `_is_partner_compatible` | `468-476` | `isPartnerCompatible` | **Ported, verified** (`tests/partner-matching.test.ts`). |

### `mailing.list` (`models/mailing_list.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_mailing_count` | `51-62` | none | **Gap**: SQL count. |
| `_compute_mailing_list_statistics` | `64-111` | `computeListPercentages` | **Ported, verified** (`tests/statistics.test.ts`) for the percentages; the SQL statistics fetch and bounce query are **Gap**. |
| `write` | `113-126` | none | **Gap**: archive guard with a search. |
| `_compute_display_name` | `128-136` | `computeListDisplayName` | **Ported, verified** (`tests/mailing-list.test.ts`). |
| `action_open_import` / `action_send_mailing` / `action_view_contacts*` / `action_view_mailings` | `139-201` | none | **Gap**: window actions. |
| `action_mailing_lists_merge` | `204-220` | `sortMailingListsForMerge` | **Ported, verified** (`tests/mailing-list.test.ts`) for the destination order; the action is a **Gap**. |
| `action_merge` | `222-315` | none | **Gap**: SQL merge and writes. |
| `_mailing_list_get_contact_condition` | `317-322` | none | **Gap**: SQL condition over the blacklist. |
| `_mailing_list_get_select_fields` | `324-330` | none | **Gap**: SQL select fields. |
| `_update_subscription_from_email` | `332-415` | `planSubscriptionSwitch`, `subscriptionUpdateMessage` | **Ported, verified** (`tests/subscription.test.ts`) for the opt-out/opt-in switches, missing-list creation and note body. Searches, writes and `message_post` are **Gap**. |
| `_post_subscribe_hook` | `417-419` | none | **Out of scope**: empty hook. |
| `_mailing_get_default_domain` | `427-428` | `computeMailingListDefaultDomain` | **Ported, verified** (`tests/mailing-list.test.ts`). |
| `_mailing_get_opt_out_list` | `430-443` | `computeOptOutEmails` | **Ported, verified** (`tests/recipients.test.ts`): an opt-in on any list keeps the email. |
| `_fetch_contact_statistics` | `445-486` | none | **Gap**: SQL aggregate. |
| `_get_contact_statistics_fields` | `488-513` | none | **Gap**: SQL expressions. |
| `_get_contact_statistics_joins` | `515-519` | none | **Gap**: SQL joins. |

### `mailing.trace` (`models/mailing_trace.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| trace type/status/failure selections | `73-118` | `TRACE_STATUS_SELECTION`, `FAILURE_TYPE_SELECTION` | **Out of scope**: ORM fields. The selection maps are ported (`tests/fields.test.ts`); the status documentation is not. |
| `_check_res_id_is_set` constraint | `120-123` | `isValidTraceResId` | **Ported, verified** (`tests/traces.test.ts`). The database CHECK is a **Gap**. |
| `_compute_display_name` | `127-130` | `computeTraceDisplayName` | **Ported, verified** (`tests/traces.test.ts`). |
| `create` | `132-136` | `computeMailMailIdInt` | **Ported, verified** (`tests/traces.test.ts`) for the copied mail id; the create is a **Gap**. |
| `action_retry_failed` | `138-142` | `isRetryableTrace`, `retryFailedTraceDomain` | **Ported, verified** (`tests/traces.test.ts`); the mailing retry is a **Gap**. |
| `action_view_contact` | `144-152` | none | **Gap**: window action. |
| `set_sent` | `154-162` | none | **Gap**: write and timestamp; the status values are documented in `TRACE_STATUS_SELECTION`. |
| `set_opened` | `164-180` | `planOpenedUpdate`, `contactSideEffectsForTraceUpdate` | **Ported, verified** (`tests/traces.test.ts`): open/reply are skipped, contact traces update their datetimes. The write and contact search are **Gap**. |
| `set_clicked` | `182-197` | `contactSideEffectsForTraceUpdate` | **Ported, verified** for the side-effect decision; the write is a **Gap**. |
| `set_replied` | `199-215` | `contactSideEffectsForTraceUpdate` | **Ported, verified** for the side-effect decision; the write is a **Gap**. |
| `set_bounced` / `set_failed` / `set_canceled` | `217-245` | none | **Gap**: writes of status, reason and type. |
| `_action_view_mailing_statistics_filtered` | `247-306` | `planStatisticsAction` | **Ported, verified** (`tests/traces.test.ts`): per-KPI domain filter, context defaults and help texts. The action dictionary assembly is a **Gap**. |

### `utm.campaign` (`models/utm_campaign.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| A/B and statistics fields | `13-45` | `AB_TESTING_WINNER_SELECTION` | **Out of scope**: ORM fields; the winner selection map is ported (`tests/fields.test.ts`). |
| `_compute_ab_testing_completed` | `47-50` | `computeAbTestingCompleted` | **Ported, verified** (`tests/ab-testing.test.ts`). |
| `_compute_mailing_mail_count` | `52-66` | `aggregateMailingCounts` | **Ported, verified** (`tests/ab-testing.test.ts`); the read_group is a **Gap**. |
| `_compute_statistics` | `68-120` | `computeCampaignStatistics` | **Ported, verified** (`tests/statistics.test.ts`); the SQL is a **Gap**. |
| `_compute_is_mailing_campaign_activated` | `122-123` | none | **Gap**: group check. |
| `_get_mailing_recipients` | `125-135` | none | **Gap**: trace search. The result feeds `selectAbTestingRecipients` as an input. |
| `_cron_process_mass_mailing_ab_testing` | `137-152` | `selectAbTestingWinner` | **Ported, verified** for the winner choice it delegates to; the cron is a **Gap**. |

### `mail.mail` (`models/mail_mail.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `mailing_id`, `mailing_trace_ids` fields | `10-15` | none | **Out of scope**: ORM fields. |
| `_get_tracking_url` | `17-25` | `computeTrackingUrl` | **Ported, verified** (`tests/links.test.ts`). |
| `_generate_mail_recipient_token` | `27-28` | `generateMailRecipientToken` | **Ported, verified** (`tests/links.test.ts`). |
| `_filter_mail_mail_servers` | `30-34` | `filterMailServersForMailing` | **Ported, verified** (`tests/mail-mail.test.ts`). |
| `_prepare_outgoing_body` | `36-62` | `prepareOutgoingBody`, `applyTraceToShortenedLinks`, `appendContentToHtml`, `trackingImageHtml` | **Ported, verified** (`tests/mail-mail.test.ts`): the /r/ trace suffix and the tracking pixel insertion, using a port of `URL_REGEX` (`odoo/tools/mail.py:514`) and of `append_content_to_html` (`odoo/tools/mail.py:739-790`). `super()` body cleaning is the caller's. |
| `_prepare_outgoing_list` | `64-111` | `replaceGenericLinks`, `computeOutgoingHeaders` | **Ported, verified** (`tests/mail-mail.test.ts`): recipient-specific unsubscribe/view links and the four headers. SMTP assembly is a **Gap**. |
| `_postprocess_sent_message` | `113-118` | `computeTraceStatusFromMailOutcome` | **Ported, verified** (`tests/traces.test.ts`); the trace writes are a **Gap**. |

### `link.tracker` (`models/link_tracker.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `mass_mailing_id`, click fields | `9-21` | none | **Out of scope**: ORM fields. |
| `_prepare_click_values_from_route` | `23-37` | `prepareClickValues` | **Ported, verified** (`tests/traces.test.ts`). |
| `add_click` | `39-46` | `clickTraceActions` | **Ported, verified** (`tests/traces.test.ts`) for the opened+clicked decision; the click create is a **Gap**. |
| `_action_view_mailing_statistics` | `48-79` | none | **Gap**: window action. |

### `mailing.filter` (`models/mailing_filter.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_check_mailing_domain` | `29-42` | `mailingFilterDomainIsChecked`, `parseMailingFilterDomain` | **Ported, verified** (`tests/domain.test.ts`): only a non-empty domain is checked and it must parse. The model search is a **Gap**. |
| `_compute_mailing_count` | `44-55` | none | **Gap**: read_group. |
| `action_view_recipients` | `57-79` | none | **Gap**: window action. |
| `action_view_mailings` / `action_send_mailing` | `81-98` | none | **Gap**: window actions. |

### `mailing.subscription` and `mailing.subscription.optout` (`models/mailing_subscription.py`, `mailing_subscription_optout.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_opt_out_datetime` | `38-42` | `computeOptOutDatetime` | **Ported, verified** (`tests/subscription.test.ts`). |
| `create` | `44-48` | `normalizeSubscriptionValues` | **Ported, verified** (`tests/subscription.test.ts`); the create is a **Gap**. |
| `write` | `50-53` | `normalizeSubscriptionValues` | **Ported, verified**; the write is a **Gap**. |
| `open_mailing_contact` | `55-69` | none | **Gap**: window action. |
| `_unique_contact_list` constraint | `30-33` | none | **Gap**: database unique constraint. |
| optout `sequence` default | `mailing_subscription_optout.py:14` | none | **Out of scope**: field default 10. |

### `mail.blacklist` (`models/mail_blacklist.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `opt_out_reason_id` field | `11-15` | none | **Out of scope**: ORM field. |
| `_track_log_get_default_subtype` | `16-23` | `computeDefaultSubtype` | **Ported, verified** (`tests/traces.test.ts`): returns `mail.mt_comment` when an opt-out reason is tracked. |

### Company, partner, settings, users and groups

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `res.company._get_social_media_links` | `res_company.py:11-22` | `getSocialMediaLinks`, `SOCIAL_MEDIA_FIELDS` | **Ported, verified** (`tests/social.test.ts`). |
| `res.company.update_social_links` | `res_company.py:24-37` | `invalidSocialLinkKeys` | **Ported, verified** (`tests/social.test.ts`) for the key validation. The UserError and write are **Gap**. |
| `res.company.get_mailing_snippet_info` | `res_company.py:39-53` | `computeMailingSnippetInfo` | **Ported, verified** (`tests/social.test.ts`). |
| `res.partner._compute_mailing_contact_id` | `res_partner.py:19-36` | `selectBestMailingContact` | **Ported, verified** (`tests/partner-matching.test.ts`) for the selection; the subscription search and write are **Gap**. |
| `res.partner.action_open_mailing_contacts` | `res_partner.py:38-53` | none | **Gap**: window action. |
| `res.config.settings._onchange_mass_mailing_outgoing_mail_server` | `res_config_settings.py:35-38` | `computeMailServerOnchange` | **Ported, verified** (`tests/mailing-model.test.ts`). |
| `res.config.settings.get_values` / `set_values` | `res_config_settings.py:40-56` | none | **Gap**: cron and view activation. |
| `res.users._get_activity_groups` | `res_users.py:11-20` | none | **Gap**: renames the systray entry. |
| `res.groups._get_light_group_xmlids` | `res_groups.py:9-14` | none | **Out of scope**: xml id list append. |
| `res.partner.mailing_contact_id(s)` fields | `res_partner.py:10-17` | none | **Out of scope**: ORM fields. |

### `utm.medium` and `utm.source` (`models/utm_medium.py`, `utm_source.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_unlink_except_linked_mailings` | `utm_medium.py:13-23`, `utm_source.py:13-23` | none | **Gap**: protected unlink with a formatted UserError; the `utm` protected-ref logic is in `docs/diff/utm.md`. |

### `ir.mail_server`, `ir.model`, `ir.attachment`, `ir.http`, `ir.ui.view`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `ir.mail_server._active_usages_compute` | `ir_mail_server.py:19-37` | none | **Gap**: formatted usage strings and searches. |
| `ir.mail_server._check_owner_user_id_not_mass_mailing` | `ir_mail_server.py:39-60` | none | **Gap**: owner constraint; the decisions need config parameters and mailing searches. |
| `ir.model._compute_is_mailing_enabled` | `ir_model.py:16-18` | `isMailingEnabledModel` | **Ported, verified** (`tests/mailing-model.test.ts`). |
| `ir.model._search_is_mailing_enabled` | `ir_model.py:20-37` | `filterMailingEnabledModels` | **Ported, verified** (`tests/mailing-model.test.ts`); the search itself is a **Gap**. |
| `ir.attachment._get_mimetype_exempt_groups` | `ir_attachment.py:9-10` | none | **Out of scope**: group xml id append. |
| `ir.http._get_translation_frontend_modules_name` | `ir_http.py:10-12` | none | **Out of scope**: module name append. |
| `ir.ui.view.technical_usage` | `ir_ui_view.py:7` | none | **Out of scope**: selection value. |

### `mail.render.mixin` and `mail.thread`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `mail.render.mixin._render_template_postprocess` | `mail_render_mixin.py:11-24` | `shouldShortenLinksPostConvert` | **Ported, verified** (`tests/mail-mail.test.ts`) for the context decision; `_shorten_links` is a **Gap**. |
| `mail.render.mixin._should_track_node` | `mail_render_mixin.py:26-29` | `shouldTrackNode` | **Ported, verified** (`tests/mail-mail.test.ts`). |
| `mail.thread._message_route_process` | `mail_thread.py:17-28` | `extractMessageIds` | **Ported, verified** (`tests/traces.test.ts`) for the References message-id extraction; the trace writes are **Gap**. |
| `mail.thread.message_mail_with_source` / `message_post_with_source` | `mail_thread.py:31-46` | `MESSAGE_POST_MAILING_OFF_CONTEXT` | **Ported, verified** (`tests/traces.test.ts`): the context that turns mass mailing off; the calls are **Gap**. |
| `mail.thread._routing_handle_bounce` | `mail_thread.py:48-84` | `shouldAutoBlacklist` | **Ported, verified** (`tests/traces.test.ts`): 5 bounces in 13 weeks, one week apart, partner condition. The searches and blacklist add are **Gap**. |
| `mail.thread.message_new` | `mail_thread.py:86-104` | `computeMessageNewTraceDefaults` | **Ported, verified** (`tests/traces.test.ts`) for the UTM defaults; the trace search and create are **Gap**. |

### Report (`report/mailing_trace_report.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `init` / `_report_get_request_*` | `34-95` | none | **Gap**: SQL view. The report state selection is documented with the addon selections. |

### Wizards

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `mail.compose.message._action_send_mail` | `mail_compose_message.py:19-27` | `isMassMailing` | **Ported, verified** (`tests/composer.test.ts`) for the mass-mailing predicate; creating the mailing on send is a **Gap**. |
| `mail.compose.message._invalid_email_state` | `29-33` | `computeInvalidEmailState` | **Ported, verified** (`tests/composer.test.ts`). |
| `mail.compose.message._generate_mail_notification_values` | `35-39` | `shouldGenerateMailNotifications` | **Ported, verified** (`tests/composer.test.ts`). |
| `mail.compose.message._prepare_mail_values` | `41-80` | none | **Gap**: QWeb layout rendering and styles. |
| `mail.compose.message._get_done_emails` / `_get_optout_emails` | `82-92` | `computeSeenEmails`, `computeOptOutEmails` | **Ported, verified** for the sets they add (`tests/recipients.test.ts`); the base list is the caller's. |
| `mail.compose.message._prepare_mail_values_mailing_traces` | `94-118` | `prepareTraceValues` | **Ported, verified** (`tests/composer.test.ts`). |
| `mail.compose.message._prepare_mailing_values` | `120-134` | `prepareMailingValues` | **Ported, verified** (`tests/composer.test.ts`). |
| `mail.compose.message._manage_mail_values` | `136-152` | `partitionCanceledMailValues` | **Ported, verified** (`tests/composer.test.ts`). |
| `mail.compose.message._is_mass_mailing` | `154-159` | `isMassMailing` | **Ported, verified** (`tests/composer.test.ts`). |
| `mailing.contact.import.action_import` | `mailing_contact_import.py:15-123` | `planContactImport`, `importSummaryMessage` | **Ported, verified** (`tests/import.test.ts`): dedupe, existing contact list merge, ignored count and messages. The creates and notification actions are **Gap**. |
| `mailing.contact.import.action_open_base_import` | `125-126` | none | **Gap**: client action. |
| `mailing.contact.to.list.action_add_contacts` | `mailing_contact_to_list.py:15-21` | none | **Gap**: dispatch and UserError. |
| `mailing.contact.to.list._action_add_mailing_contacts` | `23-35` | none | **Gap**: window action. |
| `mailing.contact.to.list._action_add_res_partners` | `37-79` | `computeContactToListMessage` | **Ported, verified** (`tests/subscription.test.ts`) for the notification parts and type. The partner conversion and writes are **Gap**. |
| `mailing.contact.to.list._get_no_contact_details_message` | `81-83` | `noContactDetailsMessage` | **Ported, verified** (`tests/subscription.test.ts`). |
| `mailing.contact.to.list._add_contacts_to_mailing_list` | `85-102` | `planContactListAdd` | **Ported, verified** (`tests/subscription.test.ts`); the write is a **Gap**. |
| `mailing.mailing.schedule.date.action_schedule_date` | `mailing_mailing_schedule_date.py:14-16` | `planScheduleWizard` | **Ported, verified** (`tests/schedule.test.ts`); the write and queue action are **Gap**. |
| `mailing.mailing.test.send_mail_test` | `mailing_mailing_test.py:96-172` | `parseTestRecipients`, `testMailingSubject`, `incorrectAddressesMessage` | **Ported, verified** (`tests/composer.test.ts`) for the recipient split, subject and error line. The mail create/send/unlink is a **Gap**. |
| `mailing.mailing.test` preview computes | `mailing_mailing_test.py:48-94` | none | **Gap**: composer rendering. |

### Controllers (`controllers/main.py`, `controllers/legacy.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_check_mailing_email_token` | `main.py:19-52` | `checkMailingEmailToken` | **Ported, verified** (`tests/links.test.ts`): the four outcomes over all credential combinations. The browse and exists are inputs. |
| `_fetch_blocklist_record` / `_fetch_contacts` / `_fetch_subscription_optouts` | `main.py:56-73` | none | **Gap**: searches. |
| `_fetch_user_information` | `main.py:75-83` | `fetchUserInformation` | **Ported, verified** (`tests/links.test.ts`). |
| Routes (`mailing_my`, unsubscribe one-click/confirm/view, list update, feedback, blocklist add/remove, tracking, report deactivate, preview) | `main.py:85-564`, `legacy.py:14-21` | `unsubscribedListName`, `partitionSubscriptionLists` | **Gap** for HTTP. The two page-value decisions are **Ported, verified** (`tests/subscription.test.ts`). |

### Static JavaScript (`static/src/`)

| Odoo 20 function or file | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `formatFullRangePercentage` | `views/format_utils.js:4-13` | `formatFullRangePercentage` | **Ported, verified** (`tests/web.test.ts`), with a port of the web `formatFloat` chain (`roundPrecision`, `roundDecimals`, `formatFixedDecimals`, `insertThousandsSep`). The formatter registry is a **Gap**. |
| `GOOGLE_FONTS`, font URL in `loadGoogleFonts` | `iframe/mass_mailing_iframe_utils.js:5-69` | `GOOGLE_FONTS`, `googleFontsUrl` | **Ported, verified** (`tests/web.test.ts`) for the map and URL; `loadCSS` is a **Gap**. |
| `preprocessFilterDomains` | `fields/html_field/mass_mailing_html_field.js:496-514` | `computeFilterDomainTif` | **Ported, verified** (`tests/web.test.ts`). The rest of the editor field is a **Gap**. |
| `getStyleSheets`, `loadCSSSheets` | `utils/iframe_assets.js` | none | **Gap**: fetch, cache and retry. |
| snippet preprocessor/model | `builder/mass_mailing_snippet_preprocessor.js`, `builder/mass_mailing_snippet_model.js` | none | **Gap**: DOM manipulation and rendering. |
| `SnippetVisibilityOption` | `builder/options/snippet_visibility_option.js` | none | **Gap**: UI component. |
| `DomainSavableField` | `fields/domain_savable_field/domain_savable_field.js` | none | **Gap**: UI field. |
| `Subscribe` interaction | `interactions/subscribe.js` | none | **Gap**: browser interaction and RPC. |
| theme service and selector | `themes/theme_service.js`, `themes/theme_selector/*.js` | none | **Gap**: services and iframe. |
| builder plugins, options, tabs | `builder/**` | none | **Gap**: editor plugins. |
| `mailing_preview_iframe` | `components/mailing_preview_iframe/*.js` | none | **Gap**: iframe component. |
| other field/view components | `fields/**`, `views/**` | none | **Gap**: UI components. |

## Gaps

The gaps above share four causes:

1. **ORM and DML**: creates, writes, unlinks, searches, read groups and SQL
   merges (`mailing.mailing.create/write`, `mailing.list.action_merge`,
   `mailing.trace.set_*`, the report SQL view, and every compute that reads a
   group). The decisions these methods make are ported where they are pure;
   the database access stays with the caller.
2. **Mail and HTTP**: composing and sending mail, SMTP headers, cron
   triggers, controllers and routes. Header and body values are ported
   (`computeOutgoingHeaders`, `replaceGenericLinks`, `prepareOutgoingBody`,
   `checkMailingEmailToken`); the transport is not.
3. **QWeb, views and assets**: window actions, templates, SCSS, iframes and
   the editor/builder JavaScript. The pure JavaScript helpers are ported
   (`formatFullRangePercentage`, `googleFontsUrl`, `computeFilterDomainTif`).
4. **Third-party services and binaries**: HTTP image fetch, PIL cropping,
   lxml tree rewriting, attachment storage and tokens. The regexes and
   constants they use are ported (`INLINE_IMAGE_RE`, `MSO_COMMENT_RE`,
   `matchInlineImage`).

## Verified versus unknown

**Verified** by `packages/addon-mass-mailing/tests/` (213 tests over 20
files): the domain parser and `Domain.OR` normalization; state order and
selection maps; the sender, reply-to, model and schedule decision trees; all
mailing, campaign and contact ratio computations and `floatRound`; A/B sample
sizes, recipient sampling, totals and winner choice; recipient counts, opt-out
sets and link tracker values; recipient tokens with the exact hashed payloads,
unsubscribe/view/tracking URLs and the token check outcomes; shortened-link
tracing, tracking pixel insertion, unsubscribe headers and generic link
replacement; inline image matching, MSO comments and `is_html_empty`;
contact name/opt-out/search/create plans and partner matching keys; contact
import dedupe and messages; composer mass-mailing plans; subscription
switching and notification parts; trace display, opened skip, retry filter,
statistics KPI plans, bounce blacklist rule and message-id extraction; social
link maps; and the JavaScript float formatting and font URL. Expected values
are transcribed from the Odoo source or asserted by the cited Odoo tests; no
differential run against a live Odoo is included.

**Unknown**: the ORM compute/store/`depends`/`precompute` wiring and recompute
triggers; recordset batching and cache invalidation; translations (messages
are English); the exact `Domain.OR` repr against Odoo for nested operators
(the prefix normalization is ported from `domains.py`, but only simple unions
are asserted); `random.sample` distribution; `email_normalize`/`getaddresses`
edge cases behind the import and test-recipient parsers (they take simplified
plain-value inputs); the web localization defaults (`grouping`,
`decimalPoint`) that the caller supplies; and every SQL query's result.