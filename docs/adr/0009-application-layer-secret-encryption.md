# Secrets are encrypted in the application and the database holds only ciphertext

Odoo stores SMTP and LDAP passwords, OAuth tokens, payment provider keys, certificate passwords and IAP tokens as plain text columns. Anyone with a
database dump, a replica or a backup reads every credential. The port stack carried this over as an open decision (port-stack report, section 6,
item 2). This ADR closes it for the schema. It decides column shapes only; the encryption code is not part of this change.

## Decision

1. **Where.** The application encrypts before it writes and decrypts after it reads. PostgreSQL never sees a key or plaintext (no `pgcrypto`, no
   server-side functions). A stolen dump is unreadable without the application's key.
2. **Cipher.** AES-256-GCM with a random 96-bit nonce per value. The authenticated data is the string `<table>.<column>`, so a ciphertext copied
   into another column fails to decrypt. The row id is not bound, because a value is often encrypted before the row has an id.
3. **Stored format.** One text value in the same column: `enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>`.
   - `key id` is 1 to 32 characters of `[A-Za-z0-9_-]`. It names the key that encrypted the value, so rotation needs no extra column.
   - `v1` names the format and cipher. A future cipher is `v2` and needs a migration that widens the CHECK.
   - The base64url body has no padding and is at least 38 characters (12 nonce bytes plus 16 tag bytes).
4. **Column shape.** No rename and no key-id or version column. Column names stay the Odoo names. Column types become `text`; `IapAccount.account_token`
   changes from `varchar(43)` to `text` because an envelope is longer. The two binary secrets (`MailServer.smtp_ssl_private_key`) stay `bytea` and hold the
   same envelope as ASCII bytes.
5. **Database guard.** Every secret column has `CHECK (col IS NULL OR col ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$')`
   (`encode(col, 'escape') ~ ...` for `bytea`), named `<column>_ciphertext_check`. A bug or a hand-written insert cannot store plaintext. The constraint
   is not `NOT VALID`: the stack is undeployed, and a database that holds plaintext must be encrypted before this migration, which then fails loudly
   otherwise.
6. **Keys.** Keys come from the process environment or a vault, never from the database, source code, fixtures or logs. The active key id and the
   key set are supplied by deployment configuration; the application refuses to start without the active key. There is one key set per tenant
   database (ADR 0007). Rotation: add the new key, make it active, then re-encrypt rows whose value does not start with `enc:v1:<active id>:`
   in a background job, then retire the old key. Decrypted values and keys must not appear in logs, error messages, query logs or audit rows.
7. **Which columns.** 69 columns in 39 addons, listed below. The rule: a credential the server must read back to use (send mail, call a provider,
   sign a webhook). Excluded:
   - Hashes: API key `key` and TOTP `key` (already one-way).
   - Public identifiers: publishable, client and public keys, merchant and account ids, `client_id`s.
   - Cursors and expiry values: `*_sync_token`, `*_token_validity`, `*_expiry`, `*_expiration`.
   - **Lookup tokens**: `access_token` columns (portal links, `mail_guest`, calendar attendees, surveys, POS, website visitors) and `invite_token`.
     They are matched by equality, and randomized encryption cannot be searched. They stay plain, as in Odoo. A later decision may store an HMAC
     digest for verify-only tokens; recoverable ones (calendar links in mail) would also need a blind index. Open.
8. **Where the code lives.** A new package `packages/pkg-secrets` (lowest tier, `pkg-*`) with root entry points (for example `index.ts` exporting
   `encryptSecret`, `decryptSecret`, `isCiphertext`) and its implementation under `lib/`. It does not import `pkg-db`. Services call it and then write
   through `pkg-db`. This fits `packages/README.md` without a bypass. The package is not created in this change.

## Secret columns

- `base`: `MailServer.smtp_pass`, `MailServer.smtp_ssl_private_key` (bytea)
- `auth_ldap`: `CompanyLdap.ldap_password`
- `certificate`: `CertificateKey.password`, `Certificate.pkcs_password`
- `iap`: `IapAccount.account_token`
- `microsoft_account`: `UserMicrosoftToken.calendar_refresh_token`, `calendar_token`
- `mail`: `FetchmailServer.password`, `MailIceServer.credential`, `MailPushDevice.keys`
- `google_gmail`, `microsoft_outlook`: refresh and access token on the fetchmail sidecars
- `auth_oauth`: `UserAuthOauth.oauth_access_token`
- `google_calendar`: `UserSettingsGoogleCalendar.google_calendar_token`, `google_calendar_rtoken`
- `sms_twilio`: `CompanySmsTwilio.sms_twilio_auth_token`
- `website`: `ViewWebsite.visibility_password`, `WebsiteWebsite.google_maps_api_key`, `plausible_shared_key`
- `website_slides`: `WebsiteWebsiteSlides.website_slide_google_app_key` (sent as the `key` parameter of server-side Google Drive and YouTube API requests, `slide_slide.py:1037-1046`, read with `groups="base.group_system"`)
- `website_address_autocomplete`: `google_places_api_key`
- `account_edi_proxy_client`: `AccountEdiProxyClientUser.refresh_token`
- `account_peppol`: `CompanyAccountPeppol.account_peppol_migration_key` (sent to the Peppol proxy, read with `sudo()`, cleared after use)
- `sale_gelato`: `CompanySaleGelato.gelato_api_key` (sent to the Gelato API, read with `sudo()`) and `gelato_webhook_secret` (compared with the webhook signature)
- 14 `pos_*` payment terminal addons (`pos_adyen`, `pos_bancontact_pay`, `pos_cashdro`, `pos_cashmatic`, `pos_dpopay`, `pos_glory_cash`, `pos_mercado_pago`, `pos_pine_labs`, `pos_qfpay`, `pos_razorpay`, `pos_safaricom`, `pos_sumup`, `pos_viva_com`, `pos_worldline`): 19 credentials on the `PosPaymentMethod*` sidecars (API keys, passwords, bearer tokens, client and consumer secrets, webhook secret, security token, QFPay POS and notification keys). `viva_com_webhook_verification_key` stays plain: Odoo uses it as the webhook lookup token (decision 7).
- `l10n_id`: `PartnerBankAccountL10nId.l10n_id_qris_api_key`
- `l10n_vn_edi_viettel`: `CompanyL10nVnEdiViettel.l10n_vn_edi_password` (SInvoice account password, read with `sudo()` and sent to the Viettel API) and `l10n_vn_edi_token` (access token the server stores for 5 minutes and sends as a cookie). `l10n_vn_edi_username` stays plain (account identifier).
- `l10n_gr_edi`, `l10n_gr_edi_e_invoo_bridge`, `l10n_hr_edi`, `l10n_hu_edi`, `l10n_pl_edi`, `l10n_ro_edi`, `l10n_rs_edi`: 12 credentials on the `CompanyL10n*` sidecars (`l10n_gr_edi_aade_key`, `l10n_gr_edi_methodoos_api_token`, `l10n_hr_mer_password`, `l10n_hu_edi_password`, `l10n_hu_edi_signature_key`, `l10n_hu_edi_replacement_key`, `l10n_pl_edi_access_token`, `l10n_pl_edi_refresh_token`, `l10n_ro_edi_access_token`, `l10n_ro_edi_client_secret`, `l10n_ro_edi_refresh_token`, `l10n_rs_edi_api_key`), all sent to the tax authority or e-invoice API. User names, user ids and the IAP `pdp_authentication_uuid` stay plain (decision 7).
- `l10n_eg_edi_eta`, `l10n_eg_edi_pos`, `l10n_in_edi`, `l10n_in_ewaybill`, `l10n_jo_edi`, `l10n_pk_edi`, `l10n_pk_edi_pos`, `l10n_sa_edi`, `l10n_tw_edi_ecpay`: 15 credentials (`l10n_eg_client_secret`, `L10nEgEdiThumbDrive.pin` and `access_token`, `l10n_eg_edi_pos_access_token`, `l10n_eg_edi_pos_client_secret`, `l10n_in_edi_password`, `l10n_in_edi_token`, `l10n_in_ewaybill_password`, `l10n_jo_edi_secret_key`, `l10n_pk_edi_production_auth_token`, `l10n_pk_edi_pos_token`, `l10n_sa_compliance_csid_json`, `l10n_sa_production_csid_json` (JSON with the CSID secret), `l10n_tw_edi_ecpay_hashkey`, `l10n_tw_edi_ecpay_hashIV`), all sent to the tax authority or e-invoice API. The thumb drive `access_token` authenticates the server to the signing service, so it is not a lookup token. User names, client identifiers, token validity values and `l10n_sa_private_key_id` (a foreign key to `CertificateKey`) stay plain (decision 7).
- 22 payment provider addons (`payment_adyen` to `payment_xendit`): API keys, secret keys, HMAC keys, webhook secrets, access and refresh tokens,
  hash keys and salts on the provider sidecars, plus `payment_toss_payments_payment_secret` on the transaction sidecar.

The authoritative list is the 118 `ciphertext (ADR 0009)` comments in `packages/pkg-db/prisma/models/` and the 71 `*__z_secret_ciphertext` migrations
(`z_` makes each sort after the other migrations of its addon, which create the tables).

## Considered options

- **Application-layer AEAD in the same column (selected).** Smallest schema change, and the CHECK enforces the rule in the database.
- **Separate `secret` table with key id and version columns.** Clean rotation metadata, but a join on every provider read, and it moves columns away
  from the Odoo names.
- **`pgcrypto` or `pg_tde`.** Keys and plaintext reach the database server and its logs; `pg_tde` protects only files at rest.
- **Deterministic encryption.** Allows equality lookup, but equal plaintexts give equal ciphertexts and leak reuse.
- **Leave plain, as Odoo does.** No work, and every backup exposes every credential.

## Consequences

- Secrets cannot be filtered, sorted or compared in SQL. Odoo code that searches these columns must be redone (for example by id).
- Importing data from an Odoo database needs an encrypt step before load, or the CHECK rejects the rows.
- Losing every copy of a key makes the affected secrets unrecoverable; they must be re-entered. Key backup is a deployment duty.
- The CHECK proves the shape, not that the value decrypts or that the key id exists. Decryption failures surface in the application.
- Lookup tokens remain readable by anyone with table access (decision 7).
