# Portal

## Scope

Odoo 20 `portal` is the base of the customer portal: the `portal.mixin`
access URL/token behavior, the mail-thread token helpers, the portal address
form helpers on `res.partner` and `res.country`, the portal and share
wizards, the portal chatter message formatting, a few frontend/session
helpers and the pager. This slice adds the pure behavior in
`packages/addon-portal`: one root entry point,
`packages/addon-portal/index.ts`, with `lib/` private. Tests import only that
root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-portal` sits in tier 3, above `addon-mail` (tier 2) and
`addon-base`/`addon-base-address-extended` (tier 1), matching Odoo's
`depends` on `mail`, `base_address_extended`, `auth_signup`, `html_editor`,
`http_routing` and `web`. The package currently imports no other package.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`. Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-portal` and unit-tested; it
does not mean the ORM wiring, computes/stores, SQL, access rules, mail
sending or DML around it are ported. Caller-supplied values (search results,
`check_access` outcomes, normalized emails, rendered dates, generated
tokens) are explicit inputs.

## Method mapping

### `portal.mixin` (`models/portal_mixin.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `access_url`, `access_token`, `access_warning` fields | `12-19` | none | **Out of scope**: schema and ORM fields. |
| `_search_access_token` | `21-24` | `searchAccessToken` | **Ported**: `in`/`not in` domains; every other operator returns `null` (Odoo `NotImplemented`). |
| `_compute_access_warning` | `26-28` | `DEFAULT_ACCESS_WARNING` | **Ported** as the default `''`; model overrides are the caller's. |
| `_compute_access_url` | `30-32` | `DEFAULT_ACCESS_URL` | **Ported** as the default `'#'`; model overrides are the caller's. |
| `_portal_ensure_token` | `34-39` | `planAccessToken` | **Ported** decision (keep or write a generated token); the `sudo().write` and its cache effect are the caller's. |
| `_get_share_url` | `41-72` | `buildShareUrl` | **Ported** for the URL and parameter assembly, including the trailing `?`. `check_access('read')`, the record browse and `partner.signup_get_auth_param()` are the caller's; `_sign_token` is available as `signToken`. |
| `_get_access_action` | `74-112` | `getAccessAction` | **Ported** decision: `super` fallback, share/forced URL, forced raw access URL. `browse`, `with_user` and the `super()` action are the caller's. |
| `action_share` | `114-119` | `buildShareActionContext` | **Ported** context merge (`active_id`, `active_model` then the parsed action context). The `ir.actions` lookup and `literal_eval` are the caller's. |
| `get_portal_url` | `121-147` | `getPortalUrl` | **Ported** for suffix, token, report type, download, query string and anchor assembly; the token write is planned. |

### `mail.thread` (`models/mail_thread.py`) and `utils.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_mail_post_token_field` | `mail_thread.py:12` | none | **Out of scope**: field name constant of the model. |
| `_notify_get_recipients_groups` | `mail_thread.py:15-56` | `buildNotifyRecipientsGroups`, `buildPortalCustomerGroup`, `enablePortalRecipientGroup` | **Ported** for the group decisions: customer group with filter and access-button attrs, portal group activation, prepend order. The token/signup parameters, `sudo` writes, `_notify_get_action_link` and mail delivery are the caller's. |
| `_sign_token` | `mail_thread.py:58-75` | `signToken`, `pythonTupleRepr` | **Ported** for the HMAC-SHA256 of the `repr` tuple. The field-existence `NotImplementedError` and the `database.secret` lookup are gaps/caller. |
| `_portal_get_parent_hash_token` | `mail_thread.py:77-84` | `validateThreadWithHashPid` (`parentSignToken`) | **Gap**: the default `False` and the override hook stay in the caller; the parent token is an input. |
| `_get_allowed_access_params` | `mail_thread.py:86-88` | `getAllowedAccessParams` | **Ported**. |
| `_get_thread_with_access` | `mail_thread.py:90-96` | `getThreadWithAccess` | **Ported** decision (base access wins, otherwise sudo access only with a valid hash/pid or token). The `super()` call, browse and sudo are the caller's. |
| `validate_thread_with_hash_pid` | `utils.py:6-14` | `validateThreadWithHashPid` | **Ported**; the token values are inputs. |
| `validate_thread_with_token` | `utils.py:16-18` | `validateThreadWithToken` | **Ported**; Odoo's `compare_digest` against a `False` field would raise, this port treats it as empty (documented difference). |
| `get_portal_partner` | `utils.py:20-26` | `getPortalPartner` | **Ported** decision (hash partner, first mail partner, empty). The `sudo().browse` and `_mail_get_partners` are the caller's. |

### `res.partner` (`models/res_partner.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_frontend_writable_fields` | `11-19` | `getFrontendWritableFields` | **Ported**: the exact 13-field set, a new set per call like Odoo. |
| `_can_edit_country` | `21-23` | `canEditCountry` | **Ported** default `True`; overrides are the caller's. |
| `_has_confirmed_documents` | `25-28` | `hasConfirmedDocuments` | **Ported** default `False`; overrides are the caller's. |
| `_is_main_contact` | `30-42` | `isMainContact` | **Ported** decision; the child/user recordsets are inputs. |
| `_can_be_edited_by_current_customer` | `44-55` | `canBeEditedByCurrentCustomer` | **Ported** decision; the commercial-partner search is an input. |
| `_get_current_partner` | `57-61` | `getCurrentPartner` | **Ported** decision (public user has no partner). |
| `_get_delivery_address_domain` | `63-67` | `getDeliveryAddressDomain` | **Ported** as the domain list. |
| `_check_billing_address` | `69-79` | `checkBillingAddress`, `valuesComplete` | **Ported** decision; `read()` is the caller's, values are inputs. |
| `_check_delivery_address` | `81-94` | `checkDeliveryAddress` | **Ported** decision; same boundary. |
| `_get_required_address_fields` | `96-109` | `getRequiredAddressFields` | **Ported** union. |
| `_get_mandatory_billing_address_fields` | `111-122` | `getMandatoryBillingAddressFields` | **Ported**. |
| `_get_mandatory_delivery_address_fields` | `124-135` | `getMandatoryDeliveryAddressFields` | **Ported**. |
| `_needs_address` | `137-139` | `needsAddress` | **Ported** default `True`; overrides are the caller's. |
| `_get_mandatory_address_fields` | `141-156` | `getMandatoryAddressFields` | **Ported**. |
| `_inherit`/fields/other model methods | whole file | none | **Out of scope**: schema and ORM. |

### `res.country` (`models/res_country.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_is_zip_before_city` | `10-20` | `isZipBeforeCity` | **Ported**. |
| `_get_address_fields` | `22-45` | `getAddressFields` | **Ported**, including the `state_id` insertion and the `zip` removal (missing zip raises like `list.remove`). `get_address_fields()` of base is an input. |
| `_get_address_format_fields_mapping` | `47-59` | `getAddressFormatFieldsMapping` | **Ported**. |
| `_get_cities_data` | `61-72` | `getCitiesDomain` | **Gap**: the domain is ported, the `sudo().search_read` is out of scope. |
| `_get_cities_fields_to_fetch` | `74-75` | `getCitiesFieldsToFetch` | **Ported**. |
| `_get_partner_city_field` | `77-81` | `getPartnerCityField` | **Ported**. |
| `_enforce_city_choice` | `83-95` | `enforceCityChoice` | **Ported** with the `res.city.search_count` supplied as `cityCount`; `ensure_one` is a caller constraint. |
| `_get_vat_label` | `97-98` | `getVatLabel` | **Ported**; the translated fallback is the English `VAT`. |

### `portal.entry` (`models/portal_entry.py`)

| Odoo 20 member | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| field defaults (`sequence`, `category`, `show_in_portal`, `is_config_card`) | `4-18` | `PORTAL_ENTRY_DEFAULTS` | **Ported** as constants; the other fields are schema, out of scope. |
| `_filter_visible_portal_cards` | `20-21` | `filterVisiblePortalCards` | **Ported**; `placeholder_count` stays a Char, so `'0'` is kept. |

### `mail.message` (`models/mail_message.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_is_current_user_or_guest_author` | `11-29` | `applyCurrentUserOrGuestAuthor` | **Ported** decision; the `isinstance` checks are modelled by non-null ids, and non-matching messages keep their value like Odoo. |
| `portal_message_format` | `31-50` | none | **Gap**: the public `check_access('read')` and the private call are ORM; the pure pieces are the three rows below. |
| `_portal_get_default_format_properties_names` | `52-76` | `getDefaultFormatPropertiesNames` | **Ported**: the 14 names. |
| `_portal_message_format` | `78-174` | `formatMessageValues`, `groupReactions`, `formatAuthor`, `formatThread`, `formatLinkedThread` | **Gap** for `_read_format`, sudo reads, attachment collection and linked-message resolution; the pure value assembly (markup body, note flag, published date string, reaction groups, author, thread) is **Ported**. `format_datetime` and `ir.model.data` are caller values. |
| `_portal_message_format_attachments` | `176-196` | `formatAttachmentValues`, `normalizeAttachmentMimetype` | **Ported** for the Safari video mimetype and the token keys; token generation and the request user agent are the caller's. |

### Frontend and settings helpers

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `ir.qweb._prepare_environment` | `models/ir_qweb.py:11-25` | `buildPortalQwebValues` | **Ported** for the value update and `setdefault`; `is_html_empty` and the frontend-language lazy are resolved caller values. |
| `ir.http._get_translation_frontend_modules_name` | `models/ir_http.py:11-14` | `getFrontendTranslationModules` | **Ported**. |
| `ir.http.get_frontend_session_info` | `models/ir_http.py:16-22` | `getFrontendSessionInfo` | **Ported** for the tour keys; the rest of the session info is the caller's `super()`. |
| `ir.ui.view.customize_show` | `models/ir_ui_view.py:7-10` | none | **Out of scope**: schema field. |
| `res.config.settings.portal_allow_api_keys` | `models/res_config_settings.py:7-13` | none | **Out of scope**: settings schema and `config_parameter` storage. |
| `res.users.apikeys.description.check_access_make_key` | `models/res_users_apikeys_description.py:11-20` | `planCheckAccessMakeKey` | **Ported** for the `except AccessError` decision; the `super()` call, the settings lookup and raising are the caller's. |

### `portal.wizard` and `portal.wizard.user` (`wizard/portal_wizard.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `portal.wizard._default_partner_ids` | `24-36` | `defaultPartnerIds` | **Ported** as the deduplicated id set (Odoo's Python set order is unspecified); `browse` is the caller's. |
| `portal.wizard._compute_user_ids` | `38-47` | `computeUserIdsCommands` | **Ported** as the `Command.create` values. |
| `portal.wizard.action_open_wizard` | `49-60` | none | **Gap**: `create` and the modal action; the action dict itself is `actionOpenModal`. |
| `portal.wizard._action_open_modal` | `62-72` | `actionOpenModal` | **Ported**; the translated name is the English source string. |
| `portal.wizard.user._compute_email_state` | `97-110` | `computeEmailState` | **Ported** decision; `email_normalize` and the `search_read` are caller inputs. |
| `portal.wizard.user._compute_user_id` | `112-116` | `computeUserId` | **Ported**. |
| `portal.wizard.user._compute_group_details` | `118-132` | `computeGroupDetails` | **Ported** decision. |
| `portal.wizard.user.action_grant_access` | `134-166` | `grantAccessCheck`, `grantAccessGroupCommands` | **Ported** for the guard and the group commands; user creation, writes, signup preparation and mail are out of scope. |
| `portal.wizard.user.action_revoke_access` | `168-188` | `revokeAccessCheck` | **Ported** guard; the signup token reset and archive write are out of scope. |
| `portal.wizard.user.action_invite_again` | `190-201` | `inviteAgainCheck` | **Ported** guard; the mail is out of scope. |
| `portal.wizard.user.action_refresh_modal` | `203-206` | `actionOpenModal` | **Ported** through the same action. |
| `portal.wizard.user._create_user` | `208-218` | none | **Out of scope**: `res.users` ORM creation. |
| `portal.wizard.user._send_email` | `220-243` | none | **Out of scope**: mail template rendering and sending. |
| `portal.wizard.user._assert_user_email_uniqueness` | `245-251` | `assertUserEmailUniqueness` | **Ported** as a result with the English `UserError` messages; raising is the caller's. |
| `portal.wizard.user._update_partner_email` | `253-257` | `updatePartnerEmail` | **Ported** decision; the write is the caller's. |
| `portal.wizard.user._get_similar_users_domain` | `259-265` | `getSimilarUsersDomain` | **Ported**; email normalization is the caller's. |
| `portal.wizard.user._get_similar_users_fields` | `267-270` | `getSimilarUsersFields` | **Ported**. |
| `portal.wizard.user._is_portal_similar_than_user` | `272-276` | `isPortalSimilarThanUser` | **Ported**. |

### `portal.share` (`wizard/portal_share.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `default_get` | `12-20` | `defaultGetValues` | **Ported** for the related model/id and share link; `super()` and the record browse are the caller's. |
| `_selection_target_model` | `22-24` | `selectionTargetModel` | **Ported**; the `ir.model` search is the caller's. |
| `_compute_resource_ref` | `34-40` | `computeResourceRef` | **Ported** (unknown models are a caller-supplied set). |
| `_compute_share_link` | `42-50` | `computeShareLink` | **Ported** decision; base URL and share URL are inputs. |
| `_compute_access_warning` | `52-59` | `computeAccessWarning` | **Ported** decision. |
| `_send_public_link` | `61-84` | none | **Out of scope**: QWeb rendering, language context and `message_notify`. |
| `_send_signup_link` | `86-111` | none | **Out of scope**: signup token preparation, rendering and mail. |
| `_log_share_message` | `113-122` | `formatShareLogMessage`, `formatSharePartner`, `formatListEn` | **Ported** for the message text and partner labels; `format_list` is locale-dependent, only English (`en_US`) is implemented, and the `_message_log` write is the caller's. |
| `action_send_mail` | `124-147` | `splitSharePartners`, `shareNotificationAction` | **Ported** for the partner split (including the always-true `scope or 'b2c' == 'b2c'` expression) and the notification dict; sending mail and logging are out of scope. |

### Pager (`controllers/portal.py`)

| Odoo 20 function | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `pager` | `31-103` | `pager` | **Ported**, verified with all six vectors of `tests/test_pager.py` plus URL-arg and clamping cases. `scope` is accepted and unused, like Odoo. |
| `get_records_pager` | `105-131` | none | **Gap**: needs `browse`, `hasattr` on recordsets and token writes. |
| `_build_url_w_params` | `133-152` | none | **Out of scope**: werkzeug URL parsing/rebuilding. |

### Rest of the addon

The HTTP controllers (`controllers/*.py`), routes, templates, views, data,
security CSV, assets, i18n and the wizard views are **Out of scope**: they
are transport, rendering and storage, not DB-free model behavior. The
`res.country`/`res.partner` fields are schema and belong to the database
layer.

## Verified versus unknown

**Verified** by `packages/addon-portal/tests/` (102 tests across nine
files): the six pager vectors of `test_pager.py`, the pager URL encoding and
clamping branches, URL/token assembly of the share and portal URLs, the
access-action branches, HMAC vectors computed independently with Python,
hash/pid and token validation branches, portal-partner selection, thread
access, recipient-group planning, address field mapping and mandatory-field
sets, main-contact and editable-partner decisions, wizard email states and
guards, share partner split and list formatting, message note/mimetype/
reaction/author/thread formatting, and the frontend helpers. Expected values
are transcribed from the Odoo source and the named Odoo tests; no
differential run against a live Odoo is included.

**Unknown**: ORM compute/store/depends wiring and recompute triggers,
multi-record loops and recordset equality, `sudo` and access-right side
effects, translations and locale-specific list formatting, mail rendering
and delivery, token generation (uuid, attachment tokens, signup tokens),
`format_datetime` output, the werkzeug encoding of exotic characters, the
Python `compare_digest` behavior for non-ASCII strings, and the Python
`repr` of control characters outside the tested set. Company-dependent
context, views, security rules and DML remain unported.

## Intentional differences

- Odoo's `False` is `null`/`false` in TypeScript; a Char field is `false`
  when empty, and `planAccessToken` takes the generated uuid as an input.
- Pure decisions return values or discriminated results instead of raising:
  `UserError` guards return `{ ok: false, message }`, `AccessError` plans
  return an action, and the `StopIteration` of a missing portal recipient
  group becomes a thrown `Error`.
- `validateThreadWithToken` treats a `False` thread token as `''`; Odoo's
  `compare_digest` would raise `TypeError`.
- `formatListEn` implements only babel's English `standard` list style.
- `formatMessageValues` and `formatAttachmentValues` return new records
  instead of mutating the Odoo dicts.
- Python set order (`defaultPartnerIds`) and dict mutation
  (`buildNotifyRecipientsGroups`) are not preserved; the semantics are.

## Evidence

`odoo-old/addons/portal/models/*.py`, `odoo-old/addons/portal/wizard/*.py`,
`odoo-old/addons/portal/utils.py`,
`odoo-old/addons/portal/controllers/portal.py`,
`odoo-old/addons/portal/tests/`,
`odoo-old/odoo/addons/base/models/res_country.py`,
`odoo-old/odoo/tools/{i18n,misc}.py`, and the tests under
`packages/addon-portal/tests/`.