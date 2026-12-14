# Digest core

## Scope

Odoo 20 `digest` is the periodic KPI email addon: `digest.digest` holds the
recipients, periodicity, KPI flags and computed values, `digest.tip` the tips
shown in the mail, and `res.users`/`res.config.settings` the subscription
defaults. This slice adds the pure behavior of the four model files in
`packages/addon-digest`, with `lib/` private and one entry point at the
package root, `index.ts`. Tests import only that entry point.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-digest` sits in tier 3, above `addon-mail` (tier 2), matching the
`digest` manifest dependency on `mail`. The package imports `Domain` and
`CalendarDate` types from `@odoo/addon-mail` and `floatRound` from
`@odoo/pkg-currency/float-round`. The manifest also depends on `portal` and
`resource`; this slice imports neither (the portal controllers are out of
scope and no resource helper is needed).

Out of scope: views, assets, the frontend, controllers, the test wizard,
data records, i18n, and ORM/DML (create/write, searches, `read_group`, mail
sending, QWeb rendering) and access rules.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; `addons/digest/models/` and `addons/digest/tests/` unless
stated otherwise.

"Ported" means the pure body is in `addon-digest` and unit-tested; it does not
mean the ORM wiring is ported. A recordset is one value in the port: the
caller loops and supplies relations as ids.

## Method mapping

### `digest.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| field selections and defaults | `digest.py:29-46` | `DIGEST_PERIODICITIES`, `DIGEST_STATES`, `DIGEST_DEFAULTS`, `DIGEST_USER_DOMAIN` | **Ported** as the values: periodicity daily by default, state activated, recipients limited to non-shared users. Storage is `pkg-db`'s, not behavior. |
| `_compute_is_subscribed` | `digest.py:48-51` | `computeIsSubscribed` | **Ported**: membership of the current user in the recipients. Evidence: `test_digest.py` `test_digest_subscribe` checks `is_subscribed` around subscribe/unsubscribe. |
| `_compute_available_fields` | `digest.py:53-59` | `computeAvailableFields` | **Ported**: the `_value` companion of every set boolean field prefixed `kpi_`, `x_kpi_` or `x_studio_kpi_`, joined by `, `. No Odoo test asserts the field itself; the Studio field setup of `test_digest_custom_kpi_studio` matches the prefix rule. |
| `_get_kpi_compute_parameters` | `digest.py:61-72` | `resolveKpiCompanies`, `formatOdooDateTime` | **Ported** for the company union (the digest companies plus the current company when any digest has none) and the datetime-to-string of the context start/end. Evidence: `test_digest_kpi_res_users_connected_value` expects a digest without company to use the current one. |
| `_raise_if_not_member_of` | `digest.py:74-81` | — | **Out of scope**: access check (`has_group`, `AccessError`). |
| `_compute_kpi_res_users_connected_value`, `_compute_kpi_mail_message_total_value` | `digest.py:83-98` | `planKpiReadGroup`, `resolveKpiValue` | **Ported** as the pure read_group plan and value resolution; the access check and the SQL aggregate are out of scope. Evidence: `test_digest_kpi_res_users_connected_value` (per company and company fallback); `test_digest_numbers` renders the message counts. |
| `_onchange_periodicity` | `digest.py:100-102` | `computeNextRunDate` | **Ported**: the onchange writes the next run date of the new periodicity. Evidence: `test_assert_initial_values` for daily and weekly. |
| `create` | `digest.py:104-110` | `ensureNextRunDate` | **Ported** as the default: an empty next run date is computed from the periodicity. The create itself is out of scope. Evidence: `test_assert_initial_values`. |
| `action_subscribe`, `_action_subscribe_users` | `digest.py:116-123` | `shouldSubscribe` | **Ported** as the decision: an internal user who is not subscribed. The many2many union is out of scope. Evidence: `test_digest_subscribe` (the employee is internal, the action silently ignores non-employees). |
| `action_unsubscribe`, `_action_unsubscribe_users` | `digest.py:125-132` | `shouldUnsubscribe` | **Ported** as the decision: an internal user who is subscribed. The many2many difference is out of scope. Evidence: `test_digest_subscribe`. |
| `action_activate`, `action_deactivate`, `action_set_periodicity` | `digest.py:134-141` | — | **Out of scope**: plain ORM writes. `DIGEST_STATES` and `DIGEST_PERIODICITIES` hold the values. |
| `action_send`, `action_send_manual`, `_action_send` | `digest.py:143-180` | `computeSlowdownLogLimit`, `getNextPeriodicity`, `computeNextRunDate` | **Ported** only as the pure parts of the slowdown and rescheduling; sending, the notification and the mail loop are out of scope. Evidence: `test_digest_tone_down` and `test_digest_tone_down_wlogs` assert the resulting periodicity and next run date. |
| `_action_send_to_user` | `digest.py:182-248` | — | **Out of scope**: QWeb rendering, `mail.mail` creation, URL encoding, headers and sending. |
| `action_launch_test_wizard` | `digest.py:250-260` | — | **Out of scope**: an action window. |
| `_cron_send_digest_email` | `digest.py:262-268` | — | **Out of scope**: search, send and exception logging. |
| `_get_unsubscribe_token` | `digest.py:270-280` | — | **Out of scope**: `tools.hmac` with a sudo environment. |
| `_compute_kpis` | `digest.py:282-364` | `getAllKpiFields`, `getKpiCustomSettings`, `buildKpiIconUrl`, `sortKpiFields`, `computeMargin`, `formatCurrencyAmount` | **Ported** as the pure parts: KPI field discovery, settings, icon URL, ordering, margin and currency wrapping. The record loop is the caller's. Evidence: `test_digest_custom_kpi_studio` (field discovery and the base icon fallback); `test_digest_numbers` (the values through the template). |
| `_compute_kpis` value formatting | `digest.py:351-355` | none | **Unknown**: `format_decimalized_amount` for monetary values and `"%.2f"` for floats are not ported. |
| `_compute_tips` | `digest.py:366-385` | `buildTipSearchDomain` | **Ported** as the search domain. The search, QWeb rendering, sanitizing and the `user_ids` write are out of scope. Evidence: `test_digest_tip_description` renders a group-restricted tip. |
| `_compute_preferences` | `digest.py:387-413` | `computePreferences` | **Ported**: the slowdown notice replaces the weekly shortcut, the weekly shortcut is daily-only, and an ERP manager always gets the customize link. Translations are not ported (English msgids). No Odoo test asserts it; `test_digest_tone_down` exercises the slowdown context. |
| `_get_next_run_date` | `digest.py:415-425` | `computeNextRunDate` | **Ported**: today plus one day, week, month or three months, with dateutil's day clamping. Evidence: `test_assert_initial_values` (daily and weekly) and `test_digest_tone_down` (monthly and quarterly). |
| `_compute_timeframes` | `digest.py:427-447` | `computeTimeframes` | **Ported**: the last day, week and month windows and the window before each, as naive datetimes. Lines `:429-431` reinterpret the instant in the company timezone with `replace(tzinfo=...)`, but `relativedelta` preserves the wall clock and `fields.Datetime.to_string` formats it, so the returned naive values do not depend on the timezone (verified against dateutil). Evidence: `test_digest_numbers` seeds 3/8/15 messages for the three windows. Labels are English msgids. |
| `_calculate_kpi` | `digest.py:449-490` | `planKpiReadGroup`, `resolveKpiValue` | **Ported** as the pure parts: domain construction, groupby/aggregate selection and per-company value resolution. The `read_group` call and the field writes are out of scope. Evidence: `test_digest_kpi_res_users_connected_value` (a KPI of another company is 0; a company-less digest uses the current company). |
| `_get_company_field` | `digest.py:492-494` | `getCompanyField` | **Ported**: `company_ids` for `res.users`, `company_id` otherwise. |
| `_get_all_kpi_fields` | `digest.py:496-499` | `getAllKpiFields` | **Ported**: boolean fields with a KPI prefix. Evidence: `test_digest_custom_kpi_studio` (the Studio field is found, its `_value` is not). |
| `_get_kpi_custom_settings` | `digest.py:501-532` | `getKpiCustomSettings` | **Ported**: the action links (menu ids injected), module overrides, sequences and the cross-company set. `addon-event` extends this map in `extendKpiCustomSettings`, reusing this type. |
| `_get_margin_value` | `digest.py:534-538` | `computeMargin` | **Ported**: the relative change in percent, two digits with `float_round` (via `pkg-currency`), zero when either value is zero or they are equal. No Odoo test asserts the margin. |
| `_check_daily_logs` | `digest.py:540-560` | `computeSlowdownLogLimit` | **Ported** as the age limit per periodicity (2 days, 7 days, 1 month, 3 months). `search_count` on `res.users.log` and the slowdown decision are out of scope. Evidence: `test_digest_tone_down_wlogs` brackets each limit with a recent and an old log. |
| `_get_next_periodicity` | `digest.py:562-567` | `getNextPeriodicity` | **Ported**: daily to weekly, weekly to monthly, monthly or quarterly to quarterly. Translations are not ported. Evidence: `test_digest_tone_down`. |
| `_format_currency_amount` | `digest.py:569-572` | `formatCurrencyAmount` | **Ported**: the symbol before or after the amount with no separator. No Odoo test. |

### `digest_tip.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| fields, defaults and `_order` | `digest_tip.py:6-22` | `DIGEST_TIP_ORDER`, `DIGEST_TIP_DEFAULTS` | **Ported** as the values: ordered by sequence, default sequence 1 and default group `base.group_user` (the xml id; the caller resolves it). The model has no computes or checks in Odoo 20. Storage is `pkg-db`'s. |

### `res_config_settings.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `digest_emails`, `digest_id` | `res_config_settings.py:8-9` | `DIGEST_CONFIG_PARAMETERS` | **Ported** as the config parameter names (`digest.default_digest_emails`, `digest.default_digest_id`). The fields are storage and the settings read/write is out of scope. |

### `res_users.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `digest_ids` | `res_users.py:7` | — | **Out of scope**: a many2many field; storage is `pkg-db`'s. |
| `create` | `res_users.py:9-19` | `planDefaultDigestSubscription` | **Ported** as the decision: non-shared users are subscribed when emails are enabled and the configured digest exists; the many2many write is out of scope. No Odoo test covers it. |

## Verified versus unknown

**Verified** by `packages/addon-digest/tests/` (62 tests across 4 files): the
selections, defaults and recipient domain; subscription membership and the
subscribe/unsubscribe decisions; the available KPI field list; the company
union for KPI parameters; next run dates for all four periodicities including
month clamping; the next-run-date default; the three timeframe windows with
their previous windows, month clamping and time-of-day preservation; the
preference paragraphs for managers, regular users and slowdown; the
periodicity slowdown chain; the slowdown log limits for all four periodicities
with the Odoo boundary ages; margin values including `float_round` ties;
currency symbol placement; Odoo datetime formatting; KPI field discovery,
settings, icon URLs, ordering, domain and read_group plans and per-company
value resolution; the digest tip order, defaults and search domain; the
config parameter names; and the default-digest subscription plan.

Expected values are transcribed from the Odoo source and the cited Odoo
tests; no differential run against a live Odoo is included in this slice.

**Unknown**: translations and locale-dependent output (labels and preferences
are the English msgids); the monetary/float KPI value formatting
(`format_decimalized_amount` uses Python `round` and `%g`, not ported); the
microsecond and timezone relationship between `datetime.now()` in
`_check_daily_logs` (naive server time) and `create_date` (UTC) when the
server is not UTC; the order of a many2many/recordset union beyond first
occurrence; the actual module icons (`get_module_icon` checks the file
system); the menu ids used in KPI action links; QWeb rendering, mail delivery,
HMAC unsubscribe tokens and the HTTP controllers; and access-right behavior.

## Intentional differences

- Odoo's `False` is `null` (dates, datetimes, strings, selection values,
  domain values); ids are `bigint`.
- One record at a time: Odoo loops over a recordset, the caller loops here.
- `buildKpiDomain` keeps the additional domain's conditions as siblings of the
  conjunction instead of flattening them; the prefix form is equivalent.
- `computePreferences` returns plain strings instead of `Markup`.
- `buildTipSearchDomain` returns the canonical prefix form of Odoo's legacy
  list domain.
- `getNextPeriodicity` returns the English label, not a translated one.
