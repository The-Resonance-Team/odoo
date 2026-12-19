# Auth LDAP

## Scope

Odoo 20 `auth_ldap` authenticates users against LDAP directories: it stores one
LDAP configuration per company, formats the login into the configured LDAP
filter, queries and binds against the server, maps the LDAP entry to new
`res.users` values, changes passwords in the directory, and hooks the `res.users`
login and credential checks. It depends on `base` and `base_setup`.

The rewrite adds `packages/addon-auth-ldap`: one root entry point,
`packages/addon-auth-ldap/index.ts`, with `lib/` private. Tests import only that
root file. `.dependency-cruiser.cjs` declares `addon-auth-ldap` in tier 2, above
`addon-base` (tier 1), matching the Odoo manifest's `base` dependency;
`base_setup` is not a ported package and the ported pure code imports no other
addon.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/auth_ldap/` unless stated otherwise). Line numbers are
that checkout's.

"Ported" means the pure body is in `addon-auth-ldap` and unit-tested; it does
not mean the ORM wiring, views, data, controllers or DML around it are ported.
The LDAP network client, ORM reads and writes, session handling and rendering
are out of scope or caller-supplied.

Note that `auth_ldap` never escapes DNs: the only escaping is LDAP filter
escaping of the login through python-ldap's `ldap.filter.filter_format`.

## Method mapping

### `res.company.ldap` (`models/res_company_ldap.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `LDAP_IDENTITY_CHECK_LAST`, `LDAP_IDENTITY_CHECK_ENTRY`, `LDAP_IDENTITY_CHECK_TIMEOUT` | `15-17` | `LDAP_IDENTITY_CHECK_LAST`, `LDAP_IDENTITY_CHECK_ENTRY`, `LDAP_IDENTITY_CHECK_TIMEOUT` | **Ported**: the two session keys and the 10 * 60 second timeout. |
| `LDAPWrapper` | `20-37` | none | **Out of scope**: thin delegation to the python-ldap connection object; the connection is caller-supplied. |
| `_name`, `_description`, `_order`, `_rec_name` | `41-44` | `LDAP_CONFIG_ORDER` | **Out of scope** for the model metadata and storage; the `sequence` order is exported. |
| Fields and defaults | `46-80` | `LDAP_CONFIG_DEFAULTS` | **Out of scope** for storage, access and views; the declared defaults (sequence 10, server `127.0.0.1`, port 389, create user) are ported. |
| `_get_ldap_dicts` | `82-103` | `ldapConfigSearch`, `ldapConfigSearchDomain`, `LDAP_CONFIG_READ_FIELDS` | **Ported** for the search specification: domain `[('ldap_server', '!=', False)]`, the eleven fields in order and `order='sequence'`. The `sudo().search_read` is the caller's. |
| `_connect` | `105-122` | `buildLdapUri`, `ldapConnectionOptions`, `shouldDisableReferrals`, `odooBool` | **Ported** for the decisions: URI `ldap://<server>:<port>`, `auth_ldap.disable_chase_ref` defaults to true so referrals are disabled, and STARTTLS is requested when the TLS field is set. `ldap.initialize`, `set_option`, `start_tls_s` and the wrapper are the caller's. |
| `_get_entry` | `124-139` | `countFilterPlaceholders`, `formatLdapFilter`, `escapeLdapFilterValue`, `selectLdapEntry` | **Ported**: the login is escaped and substituted once per `%s`, results without a DN are dropped, and only exactly one remaining result is an entry. The `_query` network call and the no-placeholder warning log are the caller's. |
| `_authenticate` | `141-177` | `planLdapAuthentication`, `resolveLdapBind`, `buildLdapIdentityCheck` | **Ported** for the decisions: a blank password is refused before anything else (RFC 4513 section 6.3.1), no entry means no bind, a successful bind returns the entry, invalid credentials and other LDAP errors return none, and the identity-check session values are built. The bind and session writes are the caller's. |
| `_query` | `179-214` | `ldapQueryBindCredentials`, `resolveLdapQueryResults`, `LDAP_SEARCH_TIMEOUT_SECONDS` | **Ported** for the master-bind fallback to empty strings (anonymous/unauthenticated bind), the error-to-empty-results behavior and the subtree/60 second constants. The socket and `search_st` are the caller's. |
| `_map_ldap_attributes` | `216-233` | `mapLdapAttributes`, `SINGLE_EMAIL_RE` | **Ported**: name from the first `cn` value, the login unchanged, the configuration company, and the login as email only when it is a single valid email address. Attribute decoding and the user record are the caller's. |
| `_get_or_create_user` | `235-262` | `normalizeLdapLogin`, `planGetOrCreateUser`, `LDAP_NO_LOCAL_USER_MESSAGE` | **Ported** for the decision tree: an active local user is returned, an inactive one is denied even when creation is allowed, a missing user is created (or copied from the template user with active forced) only when configured, else the exact AccessDenied message. The SELECT, create and copy are the caller's. |
| `_change_password` | `264-291` | `canChangeLdapPassword`, `planLdapPasswordChange`, `resolveLdapPasswordModify`, `ldapPasswordModify` | **Ported** for the decisions: no entry or no permission skips, an admin bypasses, otherwise the identity check must be fresh and match this database, configuration and DN; the modify is a `MOD_REPLACE` of `userPassword` with the UTF-8 password and only its success reports a change. Connect, bind, `modify_s` and unbind are the caller's. |
| `test_ldap_connection` | `293-377` | `ldapConnectionTestNotification` | **Ported**: the exact notification actions and messages for success, server down, invalid credentials, timeout and any other LDAP error. The connection attempt and exception catching are the caller's. |

### `res.company` (`models/res_company.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `ldaps` One2many | `10-11` | none | **Out of scope**: storage, `copy=True` and the system group are ORM/security concerns. |

### `res.config.settings` (`models/res_config_settings.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `ldaps` related One2many | `10` | none | **Out of scope**: storage and settings views. |

### `res.users` (`models/res_users.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_login` | `13-32` | `planLdapLogin`, `ldapAuthResult` | **Ported** for the decisions: an existing local user re-raises after the local denial, otherwise the first configuration that authenticates wins and the result is tagged as LDAP. The super call, binds and `_get_or_create_user` are the caller's. |
| `_check_credentials` | `34-50` | `planLdapCheckCredentials`, `ldapAuthResult` | **Ported** for the decisions: only a non-empty password credential qualifies, password fallback needs interactive or unrestricted access and an active user, and the first authenticating configuration wins. The super call and binds are the caller's. |
| `_change_password` | `52-61` | `planUserPasswordChange` | **Ported** for the decision: with a new password the first LDAP configuration that changed it logs the LDAP change and clears the local password, otherwise the super implementation runs. The actual modify and logging are the caller's. |
| `_set_empty_password` | `63-69` | `planUserPasswordChange` (`clearLocalPassword`) | **Out of scope**: flush, SQL update and invalidation; the decision to clear is in the plan. |

### Shared helpers the addon uses

| Odoo 20 helper | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `ldap.filter.filter_format`, `escape_filter_chars` | python-ldap, RFC 4515 | `formatLdapFilter`, `escapeLdapFilterValue`, `countFilterPlaceholders` | **Ported**: the five special characters are escaped as lowercase-hex UTF-8 bytes, `%s` consumes one escaped login and `%%` is a literal percent. Other Python conversions raise, as they do not occur in Odoo filters. |
| `tools.single_email_re` | `odoo/tools/mail.py:804` | `SINGLE_EMAIL_RE` | **Ported**: the same anchored pattern. |
| `str2bool`, `ir.config_parameter.get_bool` | `odoo/tools/misc.py:439-467`, `odoo/addons/base/models/ir_config_parameter.py:100-105, 132-161` | `odooBool`, `shouldDisableReferrals` | **Ported**: unset, empty or invalid values yield the default; y/yes/1/true/t/on and n/no/0/false/f/off are recognized case-insensitively. |
| `request.session` identity-check access | `res_company_ldap.py:170-176, 269-278` | `buildLdapIdentityCheck`, `sameIdentityCheckEntry`, `isIdentityCheckFresh` | **Ported** as plain values; reading and writing the session is the caller's. |
| `AccessDenied` | `res_company_ldap.py:262`, `models/res_users.py:16, 37` | `planGetOrCreateUser`, `planLdapLogin`, `planLdapCheckCredentials` | **Ported** as returned plan variants (denied or rethrow) with the exact English message. |

### Data, views and manifest

| Odoo 20 file | Rewrite entry point | Status and evidence |
| --- | --- | --- |
| `views/`, `security/`, `i18n/` | none | **Out of scope**: QWeb/XML views, access rules and translations. |
| `__manifest__.py` external dependency `python-ldap` | none | **Out of scope**: the LDAP network client is caller-supplied. |

## Known gaps

- **Logging**: the warning for a filter without placeholder, the bind/exception
  errors and the user-creation debug line are not emitted; the port returns the
  decisions that lead to them.
- **Exception classes**: python-ldap's `INVALID_CREDENTIALS`, `SERVER_DOWN`,
  `TIMEOUT` and base `LDAPError` hierarchy is caller-side; the port takes the
  already-classified outcome.
- **Format conversions**: only `%s` and `%%` are supported. A filter using
  another Python conversion raises instead of formatting it.
- **Attribute values**: python-ldap's bytes/str decoding is caller-side; the
  port takes decoded strings and the first `cn` value.
- **Login normalization**: `toLowerCase().trim()` approximates Python
  `lower().strip()`; a few Unicode whitespace and casing edge cases may differ.
- **Identity-check equality**: exact keys and values are compared, like Python
  dict equality.
- **Translations**: only the English source strings are ported.
- **Local password clearing**: the SQL update of `_set_empty_password` is not
  ported, only the decision to clear.
- **`LDAPWrapper`**: the thin delegation object is not ported.