# Kernel and platform storage map (slice S1)

Slice S1 of the port stack: the `base` registry and support tables and the platform addons that
depend only on `base` and `web`. It stores data only. It does not install addons, run cron or
LDAP, issue or check API keys, TOTP codes or passkeys, send mail, profile requests or generate
data. A mapped field does not establish import support or Odoo behavior parity.

## Evidence profile

- Source: `odoo-old` (Odoo 20, commit `67611077d3eee3553491e6e6a8afe5d538dbeb7b`), read with the
  Python AST (fields, `_sql_constraints`, `models.Constraint`, `Index`, `UniqueIndex`, `init()` DDL)
  and `scripts/scan-odoo-addons.py --all --production` for selections and `selection_add`.
- Live columns: `packages/pkg-db/docs/evidence/odoo20-capture/c2-columns.csv`, an empty Odoo 20 database with
  all 632 production addons installed on a disposable `postgres:19`. All 378 S1 columns in the
  missing-column report exist there; none of the 116 non-existent columns is in S1. Nullability of
  new columns follows the live `is_nullable`; ORM-only `required` stays nullable.
- Scope: S1 slice. The current addon/tier contract is in [`prisma/addons.json`](../prisma/addons.json) and is checked by [`addon-tiers.test.ts`](../tests/addon-tiers.test.ts).
- Not verified: no reference database was built for this slice other than the shared capture, so
  there is no catalog diff of constraint names or index definitions beyond the source reading.

## Tables

| Odoo model or table                                 | Rewrite model                       | Addon (tier)                | Notes                                                                                                   |
| --------------------------------------------------- | ----------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------- |
| `ir.module.module`                                  | `Addon`                             | base (0)                    | Includes `web`, `module_type`, `imported` created by `db.py` and `base_import_module`. UNIQUE(name).    |
| `ir.module.module.dependency`, `.exclusion`         | `AddonDependency`, `AddonExclusion` | base (0)                    | `module_id` is `addon_id`, cascade.                                                                     |
| `module_country`                                    | `AddonCountry`                      | base (0)                    | Composite key.                                                                                          |
| `ir.model.constraint`, `ir.model.relation`          | `ModelConstraint`, `ModelRelation`  | base (0)                    | `model` and `module` are `model_id` and `addon_id`, cascade. UNIQUE(name, addon) on constraints.        |
| `properties.base.definition`                        | `PropertiesBaseDefinition`          | base (0)                    | UNIQUE(properties_field_id).                                                                            |
| `ir.asset`, `report.layout`                         | `Asset`, `ReportLayout`             | base (0)                    | `Asset.directive` CHECK. `website_id`, `theme_template_id`, `key` belong to `website` (S8).             |
| `ir.mail_server`                                    | `MailServer`                        | base (0)                    | CHECK certificate needs TLS; `smtp_authentication` open. OAuth and owner columns belong to later slices. |
| `ir.logging`, `ir.profile`, `ir.profile.query`      | `LogEntry`, `Profile`, `ProfileQuery` | base (0)                  | `ir_logging.write_uid` FK dropped by Odoo `init()`; there is no user column here.                       |
| `res.users.apikeys`                                 | `UserApiKey`                        | base (0)                    | Table made by `init()` DDL; `index` varchar(8) with CHECK length 8; index (user_id, index).             |
| `res.users.deletion`, `res.users.log`, `res.users.settings`, `res.device.log`, `website` | `UserDeletion`, `UserLog`, `UserSettings`, `UserDeviceLog`, `Website` | base (0) | `UserLog.user_id` is Odoo `create_uid`. `UserDeviceLog.user_id` has no FK, as in Odoo. `Website` carries the six `base` columns. |
| `res.users.settings.embedded.action`                | `UserSettingsEmbeddedAction`        | web (1)                     | UNIQUE(user_setting_id, action_id, res_id); NULL `res_id` is not deduplicated, as in Odoo.              |
| `populate.blueprint`, `.session`, `.job`, `.model.data` | `PopulateBlueprint`, `PopulateSession`, `PopulateJob`, `PopulateModelData` | populate (1) | CHECKs and partial unique index copied from `models.Constraint` and `UniqueIndex`.   |
| `printer.printer`, `ir_act_report_xml_printer_printer_rel` | `Printer`, `PrinterReport`   | printer (1)                 | `Printer.type` CHECK.                                                                                   |
| `auth_totp.device`                                  | `TotpDevice`                        | auth_totp (2)               | `_auto = False`, same DDL as API keys.                                                                  |
| `res.city`                                          | `City`                              | base_address_extended (2)   | Name translated; `state_id` is `region_id`. `l10n_*` columns belong to S10.                                                        |
| `base_import.mapping`                               | `ImportMapping`                     | base_import (2)             |                                                                                                         |
| `bus.bus`                                           | `BusMessage`                        | bus (2)                     | Index on `created_at`.                                                                                  |
| `onboarding.*` (4 models, 2 relation tables)        | `Onboarding`, `OnboardingStep`, `OnboardingProgress`, `OnboardingProgressStep`, `OnboardingStepLink`, `OnboardingProgressStepLink` | onboarding (2) | Expression unique indexes become two partial unique indexes each. |
| `web_tour.tour`, `.step`, `res_users_web_tour_tour_rel` | `Tour`, `TourStep`, `TourConsumedUser` | web_tour (2)             |                                                                                                         |
| `res.company.ldap`                                  | `CompanyLdap`                       | auth_ldap (3)               | `company` and `user` are `company_id` and `template_user_id`. Password stored in clear text.     |
| `auth.passkey.key`                                  | `PasskeyKey`                        | auth_passkey (3)            | `user_id` is Odoo `create_uid`. `public_key` is nullable (added by `init()` DDL).                       |
| `base.geo_provider`                                 | `GeoProvider`                       | base_geolocalize (3)        |                                                                                                         |
| `certificate.certificate`, `certificate.key`        | `Certificate`, `CertificateKey`     | certificate (3)             | Binary content lives in `Attachment` rows. `scope` is an open selection.                                |
| `iap.service`, `iap.service.pack`, `iap.account` and two relation tables | `IapService`, `IapServicePack`, `IapAccount`, `IapAccountCompany`, `IapAccountWarningUser` | iap (3) | Translated service texts; `account_token` varchar(43) in clear text. |

## Sidecar tables (ADR 0006)

| Odoo column(s)                                              | Sidecar                   | Addon                      |
| ----------------------------------------------------------- | ------------------------- | -------------------------- |
| `ir_attachment.original_id`                                 | `AttachmentOriginal`      | html_editor (3)            |
| `ir_model_fields.serialization_field_id`                    | `ModelFieldSerialization` | base_sparse_field (1)      |
| `res_partner.city_id`, `street_name`, `street_number`, `street_number2` | `PartnerAddressDetail` | base_address_extended (2) |
| `res_country.enforce_cities`                                | `CountryAddressSetting`   | base_address_extended (2)  |
| `res_partner.date_localization`, `should_be_geolocalized`   | `PartnerGeolocation`      | base_geolocalize (3)       |
| `res_users.tour_enabled`                                    | `UserTourSetting`         | web_tour (2)               |
| `res_users.totp_last_counter`                               | `UserTotpState`           | auth_totp (2)              |
| `res_users.microsoft_calendar_*` (3 columns)                | `UserMicrosoftToken`      | microsoft_account (3)      |

## Columns added to core tables (addon `base`)

`Company`: `sequence`, `parent_path`, `email`, `phone`, `report_header`, `report_footer`,
`company_details` (translated Html as jsonb), `uses_default_logo`, `primary_color`,
`secondary_color`, `font`, `table_design` (Odoo `report_tables_id`), `paperformat_id`,
`external_report_layout_id`. `Country.address_view_id`. `User.action_id` (home action).

## Not ported

- `html_editor.converter.test` and `html_editor.converter.test.sub`: test fixture models in
  `html_editor/models/test_models.py`.
- Columns declared by addons outside S1 (see the [S1–S10 ledger](../../../docs/diff/schema-port-stack-s01-s10.md)).
- 76 columns the report lists as missing already exist under other names; see the
  `fields` entries in `odoo-name-map.json`.
- Behavior of every addon above.
