# Communication platform storage map (slice S2)

Slice S2 of the port stack: the `mail` discuss, template, alias and tracking tables, `resource`,
`calendar`, `portal`, `sms`, `rating`, `digest`, `payment` (core tables only), `mail_group`,
`auth_oauth`, `base_automation`, `spreadsheet_dashboard`, `data_recycle`, `privacy_lookup`,
`phone_validation`, `snailmail`, `sms_twilio`, and sidecar columns of other S2 addons. 29 addons get a model folder and a migration directory. It stores
data only. It does not send mail or SMS, run discuss, sync calendars, process payments, evaluate
automation rules or render dashboards. A mapped field does not establish import support or Odoo
behavior parity.

## Evidence profile

- Source: `odoo-old` (Odoo 20, commit `67611077d3eee3553491e6e6a8afe5d538dbeb7b`), read with the Python
  AST (fields, `_sql_constraints`, `models.Constraint`, `Index`, `UniqueIndex`, `@api.constrains`).
- Live columns: `packages/pkg-db/docs/evidence/odoo20-capture/c2-columns.csv`, an empty Odoo 20 database with all 632
  production addons installed on a disposable `postgres:19`. Nullability, column set and storage type of
  every ported column come from it. The 7 S2 columns the report lists but the capture does not contain
  are not ported (see below).
- Scope: S2 slice. The current addon/tier contract is in [`prisma/addons.json`](../prisma/addons.json) and is checked by [`addon-tiers.test.ts`](../tests/addon-tiers.test.ts).
- Not verified: no reference database was built for this slice other than the shared capture, so there
  is no catalog diff of constraint names or index definitions beyond the source reading.

## Tables with an owner addon (104)

| Odoo model or table | Rewrite model | Addon (tier) |
| --- | --- | --- |
| `resource.calendar`, `resource.calendar.attendance`, `resource.calendar.leaves`, `resource.resource` | `ResourceCalendar`, `ResourceCalendarAttendance`, `ResourceCalendarLeaves`, `ResourceResource` | resource (2) |
| `discuss.call.history`, `discuss.category`, `discuss.channel`, `discuss.channel.last.interest.update`, `discuss.channel.member`, `discuss.channel.rtc.session`, `discuss.gif.favorite`, `discuss.voice.metadata`, `discuss_channel_res_groups_rel`, `email_template_attachment_rel`, `fetchmail.server`, `ir_act_server_mail_message_subtype_rel`, `ir_act_server_res_partner_rel`, `mail.activity.plan`, `mail.activity.plan.template`, `mail.alias`, `mail.alias.domain`, `mail.blacklist`, `mail.call.artifact`, `mail.canned.response`, `mail.gateway.allowed`, `mail.guest`, `mail.ice.server`, `mail.link.preview`, `mail.message.link.preview`, `mail.message.reaction`, `mail.message.schedule`, `mail.message.translation`, `mail.poll`, `mail.poll.option`, `mail.poll.vote`, `mail.presence`, `mail.push`, `mail.push.device`, `mail.scheduled.message`, `mail.template`, `mail_activity_type_mail_template_rel`, `mail_canned_response_res_groups_rel`, `mail_message_res_partner_bookmarked_rel`, `mail_scheduled_message_res_partner_cc_rel`, `mail_scheduled_message_res_partner_rel`, `mail_template_ir_actions_report_rel`, `res.users.settings.volumes`, `scheduled_message_attachment_rel` | `DiscussCallHistory`, `DiscussCategory`, `DiscussChannel`, `DiscussChannelLastInterestUpdate`, `DiscussChannelMember`, `DiscussChannelRtcSession`, `DiscussGifFavorite`, `DiscussVoiceMetadata`, `DiscussChannelRole`, `MailTemplateAttachment`, `FetchmailServer`, `ActionServerFollowerSubtype`, `ActionServerPartner`, `MailActivityPlan`, `MailActivityPlanTemplate`, `MailAlias`, `MailAliasDomain`, `MailBlacklist`, `MailCallArtifact`, `MailCannedResponse`, `MailGatewayAllowed`, `MailGuest`, `MailIceServer`, `MailLinkPreview`, `MailMessageLinkPreview`, `MailMessageReaction`, `MailMessageSchedule`, `MailMessageTranslation`, `MailPoll`, `MailPollOption`, `MailPollVote`, `MailPresence`, `MailPush`, `MailPushDevice`, `MailScheduledMessage`, `MailTemplate`, `MailActivityTypeTemplate`, `MailCannedResponseRole`, `MailMessageBookmark`, `MailScheduledMessageRecipientCc`, `MailScheduledMessageRecipient`, `MailTemplateReport`, `UserSettingsVolume`, `MailScheduledMessageAttachment` | mail (4) |
| `calendar.alarm`, `calendar.attendee`, `calendar.calendar`, `calendar.event`, `calendar.event.type`, `calendar.filters`, `calendar.recurrence`, `calendar.user`, `calendar_alarm_calendar_event_rel`, `calendar_event_res_partner_rel`, `meeting_category_rel` | `CalendarAlarm`, `CalendarAttendee`, `CalendarCalendar`, `CalendarEvent`, `CalendarEventType`, `CalendarFilters`, `CalendarRecurrence`, `CalendarUser`, `CalendarEventAlarm`, `CalendarEventPartner`, `CalendarEventTypeLink` | calendar (5) |
| `data_recycle.model`, `data_recycle.record`, `data_recycle_model_res_users_rel` | `DataRecycleModel`, `DataRecycleRecord`, `DataRecycleModelUser` | data_recycle (5) |
| `mail.tracking.value` | `MailTrackingValue` | mail_tracking (5) |
| `phone.blacklist` | `PhoneBlacklist` | phone_validation (5) |
| `privacy.log` | `PrivacyLog` | privacy_lookup (5) |
| `rating.rating` | `RatingRating` | rating (5) |
| `auth.oauth.provider` | `AuthOauthProvider` | auth_oauth (6) |
| `portal.entry` | `PortalEntry` | portal (6) |
| `sms.sms`, `sms.template`, `sms.tracker` | `SmsSms`, `SmsTemplate`, `SmsTracker` | sms (6) |
| `snailmail.letter` | `SnailmailLetter` | snailmail (6) |
| `digest.digest`, `digest.tip`, `digest_digest_res_users_rel`, `digest_tip_res_users_rel` | `DigestDigest`, `DigestTip`, `DigestUser`, `DigestTipUser` | digest (7) |
| `mail.group`, `mail.group.member`, `mail.group.message`, `mail.group.moderation`, `mail_group_moderator_rel` | `MailGroup`, `MailGroupMember`, `MailGroupMessage`, `MailGroupModeration`, `MailGroupModerator` | mail_group (7) |
| `payment.data`, `payment.method`, `payment.provider`, `payment.token`, `payment.transaction`, `payment_country_rel`, `payment_currency_rel`, `payment_method_res_country_rel`, `payment_method_res_currency_rel` | `PaymentData`, `PaymentMethod`, `PaymentProvider`, `PaymentToken`, `PaymentTransaction`, `PaymentProviderCountry`, `PaymentProviderCurrency`, `PaymentMethodCountry`, `PaymentMethodCurrency` | payment (7) |
| `sms.twilio.number` | `SmsTwilioNumber` | sms_twilio (7) |
| `base.automation`, `base_automation_ir_model_fields_rel`, `base_automation_onchange_fields_rel` | `BaseAutomation`, `AutomationTriggerField`, `AutomationOnchangeField` | base_automation (8) |
| `ir_model_spreadsheet_dashboard_rel`, `res_company_spreadsheet_dashboard_rel`, `res_groups_spreadsheet_dashboard_rel`, `res_users_spreadsheet_dashboard_favorite_filters_rel`, `res_users_spreadsheet_dashboard_rel`, `spreadsheet.dashboard`, `spreadsheet.dashboard.favorite.filters`, `spreadsheet.dashboard.group`, `spreadsheet.dashboard.share`, `spreadsheet_dashboard_allowed_users_rel` | `SpreadsheetDashboardModel`, `SpreadsheetDashboardCompany`, `SpreadsheetDashboardRole`, `SpreadsheetDashboardFavoriteFilterUser`, `SpreadsheetDashboardUser`, `SpreadsheetDashboard`, `SpreadsheetDashboardFavoriteFilters`, `SpreadsheetDashboardGroup`, `SpreadsheetDashboardShare`, `SpreadsheetDashboardAllowedUser` | spreadsheet_dashboard (8) |

Link tables (30) are `@@id` pairs with both foreign keys `ON DELETE CASCADE` and a reverse index. Their
names are chosen for readability; the Odoo table name is in `odoo-name-map.json`.

## Sidecar tables (44, ADR 0006)

One row per core or owner row, keyed by the target primary key, `ON DELETE CASCADE`. They carry the
columns an addon declares on a table it does not own. Sidecar columns that are `NOT NULL` in Odoo stay
`NOT NULL`; a service must create the sidecar row with the core row.

| Odoo table | Sidecar | Columns | Addon (tier) |
| --- | --- | ---: | --- |
| `res_company` | `CompanyResource` | 2 | resource (2) |
| `ir_act_server` | `ActionServerMail` | 15 | mail (4) |
| `ir_mail_server` | `MailServerMail` | 3 | mail (4) |
| `ir_model` | `ModelMetadataMail` | 3 | mail (4) |
| `ir_model_fields` | `ModelFieldMetadataMail` | 1 | mail (4) |
| `res_company` | `CompanyMail` | 3 | mail (4) |
| `res_partner` | `PartnerMail` | 1 | mail (4) |
| `res_users` | `UserMail` | 5 | mail (4) |
| `res_users_settings` | `UserSettingsMail` | 1 | mail (4) |
| `res_partner` | `PartnerAuthSignup` | 1 | auth_signup (5) |
| `mail_activity` | `MailActivityCalendar` | 1 | calendar (5) |
| `res_partner` | `PartnerCalendar` | 1 | calendar (5) |
| `res_users` | `UserCalendar` | 1 | calendar (5) |
| `res_users_settings` | `UserSettingsCalendar` | 1 | calendar (5) |
| `fetchmail_server` | `FetchmailServerGoogleGmail` | 3 | google_gmail (5) |
| `res_users` | `UserMailBot` | 2 | mail_bot (5) |
| `mail_message` | `MailMessageMailTracking` | 2 | mail_tracking (5) |
| `fetchmail_server` | `FetchmailServerMicrosoftOutlook` | 3 | microsoft_outlook (5) |
| `res_users` | `UserAuthOauth` | 3 | auth_oauth (6) |
| `res_groups` | `RoleAuthTimeout` | 4 | auth_timeout (6) |
| `calendar_calendar` | `CalendarCalendarGoogleCalendar` | 3 | google_calendar (6) |
| `calendar_event` | `CalendarEventGoogleCalendar` | 4 | google_calendar (6) |
| `calendar_recurrence` | `CalendarRecurrenceGoogleCalendar` | 4 | google_calendar (6) |
| `calendar_user` | `CalendarUserGoogleCalendar` | 2 | google_calendar (6) |
| `res_users_settings` | `UserSettingsGoogleCalendar` | 6 | google_calendar (6) |
| `calendar_event` | `CalendarEventMicrosoftCalendar` | 4 | microsoft_calendar (6) |
| `calendar_recurrence` | `CalendarRecurrenceMicrosoftCalendar` | 3 | microsoft_calendar (6) |
| `res_users_settings` | `UserSettingsMicrosoftCalendar` | 4 | microsoft_calendar (6) |
| `res_company` | `CompanyPartnerAutocomplete` | 1 | partner_autocomplete (6) |
| `ir_ui_view` | `ViewPortal` | 1 | portal (6) |
| `iap_account` | `IapAccountSms` | 1 | sms (6) |
| `ir_act_server` | `ActionServerSms` | 1 | sms (6) |
| `mail_notification` | `MailNotificationSms` | 2 | sms (6) |
| `mail_scheduled_message` | `MailScheduledMessageSms` | 1 | sms (6) |
| `mail_notification` | `MailNotificationSnailmail` | 1 | snailmail (6) |
| `res_company` | `CompanySnailmail` | 3 | snailmail (6) |
| `calendar_alarm` | `CalendarAlarmCalendarSms` | 1 | calendar_sms (7) |
| `mail_message` | `MailMessageMailTrackingSms` | 1 | mail_tracking_sms (7) |
| `res_company` | `CompanyPayment` | 2 | payment (7) |
| `rating_rating` | `RatingRatingPortalRating` | 3 | portal_rating (7) |
| `res_company` | `CompanySmsTwilio` | 3 | sms_twilio (7) |
| `sms_sms` | `SmsSmsSmsTwilio` | 1 | sms_twilio (7) |
| `sms_tracker` | `SmsTrackerSmsTwilio` | 1 | sms_twilio (7) |
| `ir_act_server` | `ActionServerBaseAutomation` | 1 | base_automation (8) |

## Columns added to tables owned by `mail`

`MailActivity` (`activity_plan_id`, `activity_template_id`, `res_name`), `MailMail`
(`fetchmail_server_id`), `MailMessage` (`author_guest_id`, `email_add_signature`, `email_layout_xmlid`,
`incoming_email_cc`, `incoming_email_to`, `mail_server_id`, `outgoing_email_to`, `pinned_at`,
`record_alias_domain_id`, `reply_to_force_new`). All are nullable, so existing rows get NULL.

## Constraints

- 67 SQL-level constraints and indexes in S2 addons on ported tables: 65 are ported (40 unique keys,
  two of them the split of Odoo's `COALESCE` expression index; 5 extra indexes; 21 CHECKs copied from
  `models.Constraint`); 2 (`discuss_call_history` channel and start date `IS NOT NULL`) are the
  `NOT NULL` of the column.
- 49 closed selections have a CHECK, 28 translated columns have `jsonb_typeof(...) = 'object'`.
- Open selections (extended by `selection_add` in any addon, or built from a constant or method) have no
  CHECK. A selection built from a module constant is treated as open, for example
  `calendar_recurrence.rrule_type`.
- 43 `@api.constrains` methods on 23 of the tables are ORM-only and are not ported.
- Constraints declared by addons of later slices (`im_livechat`, `crm_livechat`, `payment_custom`) are
  not ported with their columns.

## Not ported

- Columns declared by addons of later slices on S2 tables, for example the livechat columns of
  `discuss_channel` and the per-provider credential columns of `payment_provider` (S9); the
  declaring slice adds them, as sidecars.
- `res_users.name`, `.email`, `.phone` (delegated to the partner), `res_partner.contact_address_inline`
  and `res_users.outgoing_mail_server_type` (declared by two addons, absent from the live database):
  6 report rows.
- `calendar_event.videocall_source` is absent from the live database.
- Trigram indexes (`mail_blacklist.email`, `mail_canned_response.source`): they need `pg_trgm`.
- Transient wizard models (excluded by the missing-tables report).
- Behavior of every addon above.

> Q4 update: trigram indexes named in this map are now ported (`t00_base__pg_trgm` and `*__trigram_indexes`); see [the Q4 port-stack entry](../../../docs/diff/schema-port-stack-s11-s24.md).
