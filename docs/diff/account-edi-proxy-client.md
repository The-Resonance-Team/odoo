# Account EDI proxy client

## Scope

Odoo 20 `account_edi_proxy_client` is the shared proxy layer of the
electronic-invoicing addons: a proxy user per company, format and operating
mode; HMAC or asymmetric request signing; the JSON-RPC request and response
handling; registration of a user on the proxy; token renewal; payload
decryption; and the neutralization script.

The rewrite adds `packages/addon-account-edi-proxy-client`: one root entry
point, `packages/addon-account-edi-proxy-client/index.ts`, with `lib/`
private. Tests import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-account-edi-proxy-client` sits in tier 4,
above `addon-account` (tier 3), which the Odoo manifest depends on. The package
imports no other package.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/account_edi_proxy_client/` unless stated otherwise).
Line numbers are that checkout's.

"Ported" means the pure body is in `addon-account-edi-proxy-client` and
unit-tested; it does not mean the ORM wiring, HTTP transport, cryptography,
views, data or DML around it are ported. The proxy user table already exists in
`pkg-db` (`AccountEdiProxyClientUser`); this package adds behavior only.

## Method mapping

### `OdooEdiProxyAuth` (`models/account_edi_proxy_auth.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `__init__` | `20-24` | `computeProxyAuthConfig` | **Ported**: each value is the user field or False, and the private key is reduced to its presence. Odoo reads the token and key with `sudo()`; the caller passes the sudo values. |
| `__get_payload` | `26-40` | `buildProxyAuthPayload` | **Ported**: `timestamp|url path|id_client|query|body`, the query decoded like `werkzeug.url_decode` (first duplicate wins) and both parts dumped like `json.dumps(sort_keys=True)`. Expected messages in `tests/proxy-auth.test.ts` come from running the same CPython expressions on Python 3.13. |
| `__sign_request_with_token` | `42-45` | `signRequestWithToken`, `decodeRefreshToken` | **Ported**: HMAC-SHA256 over the message keyed by `base64.b64decode(refresh_token)`, hex output. The token decoder mirrors CPython's lenient `binascii.a2b_base64` (discard non-alphabet, padded final quad, ignore data after padding, reject a lone data character). |
| `__sign_with_private_key` | `47-50` | none | **Out of scope**: `certificate.key._sign` is ORM plus the `cryptography` RSA primitive. `computeProxyAuthHeaders` takes the signer as a callback. |
| `__call__` | `52-74` | `computeProxyAuthHeaders` | **Ported** for the header plan: nothing without an id_client; client-id and timestamp headers; asymmetric signature when requested and a key exists, else HMAC when a token exists. The request object, `int(time.time())` and the private-key signer are the caller's. |

### `account_edi_proxy_client.user` (`models/account_edi_proxy_user.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `AccountEdiProxyError` | `18-23` | `AccountEdiProxyError` | **Ported**: the code, the message attribute (False by default) and the text = message or code. |
| Fields | `36-65` | `EDI_MODES` | **Out of scope**: storage. The `edi_mode` selection values and labels are exported as `EDI_MODES`; `proxy_type` has an empty selection at this pin and is extended by other addons; the company default is the ORM's. |
| `_unique_id_client`, `_unique_active_company_proxy` | `67-71` | none | **Out of scope**: database constraints. The table and its indexes live in `pkg-db`; the cross-table index gaps are recorded in `docs/diff/schema-port-stack-s11-s24.md`. |
| `_get_proxy_urls` | `73-75` | `getProxyUrls` | **Ported** as the base hook: no url. Implementations in other addons override it. |
| `_get_server_url` | `77-82` | `getServerUrl` | **Ported**: explicit type or mode wins over the user's, then the lookup. Odoo lets the KeyError traceback stand; the port throws `Error('KeyError: <key>')`. |
| `_get_proxy_users` | `84-87` | `filterProxyUsers` | **Ported**: the company's users of one proxy type, in order. |
| `_get_proxy_identification` | `89-95` | `getProxyIdentification` | **Ported** as the base hook: False. Overrides in other addons raise their own UserError. |
| `_make_request` | `97-156` | `buildProxyRequestPayload`, `checkProxyRequestMode`, `handleProxyResponse`, `classifyResponseError` | **Ported** for the decisions: the JSON-RPC envelope (`params or {}`, uuid hex id), the demo guard, the HTTP error classification (404 url text, data message then error message), and the `proxy_error` branch (pop, refresh_token_expired retry, no_such_user deactivation, invalid_signature text, generic code and message). **Out of scope**: `requests.post` with auth and timeout, the lock/commit/renew/retry recursion, and archiving the user. No Odoo unit test covers it; derived from the source. |
| `_get_iap_params` | `158-167` | `computeIapParams` | **Ported**: the five params in order. The database uuid and the PEM public key bytes are caller-supplied. |
| `_register_proxy_user` | `169-215` | `computePrivateKeyName`, `demoRegistrationResponse`, `checkProxyUserExists`, `registrationErrorMessage`, `computeProxyUserValues`, `createUserUrl` | **Ported** for the values and messages: the key name, the simulated demo response, the duplicate guard, the server duplicate message, and the create values. **Out of scope**: RSA key generation, `search_count`, the HTTP request and `create()`. |
| `_renew_token` | `217-234` | `readRenewedToken`, `renewTokenUrl` | **Ported** only the response read: an `error` in the result is surfaced for logging while the refresh token is stored anyway; a missing token is a hard error like Odoo's KeyError. **Out of scope**: `lock_for_update`, the HTTP call and the write. |
| `_decrypt_data` | `236-246` | none | **Out of scope**: `certificate.key._decrypt` is ORM plus RSA, and `Fernet` is the `cryptography` library; neither is a rewrite primitive. Odoo's `test_decrypt_data` is therefore not ported. |

### `res.company` (`models/res_company.py`)

| Odoo 20 field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `account_edi_proxy_client_ids` | `1-10` | none | **Out of scope**: one2many storage and inverse; the relation is in the `pkg-db` schema. |

### `data/neutralize.sql`

| Odoo 20 statement | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `UPDATE ... SET edi_mode = CASE ...` | file | `neutralizeEdiMode` | **Ported**: demo for `l10n_it_edi`, `peppol`, `nemhandel` and `pdp`; test for every other type; untouched for `l10n_my_edi` and `l10n_gr_edi`, which their own modules archive. Odoo's `test_neutralize` asserts that no proxy user stays active outside demo mode after the whole neutralization; the port tests the per-type decision. |

### `__init__.py`, manifest, views and security

| Odoo 20 element | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_create_demo_config_param` | `__init__.py:5-6` | `DEMO_CONFIG_PARAMETER`, `DEMO_CONFIG_PARAMETER_VALUE` | **Ported** as data: the parameter name and value. The `ir.config_parameter` write is out of scope (DML). |
| Manifest metadata | `__manifest__.py` | none | **Out of scope**: module metadata, data files and the dependency list. |
| Views, access rules and record rule | `views/`, `security/` | none | **Out of scope**: UI and authorization. |

## Intentional differences

- The HTTP request object becomes plain data: `computeProxyAuthHeaders`
  returns the headers Odoo mutates onto the request.
- The clock, the uuid4 request id and the private-key signer are caller
  inputs, so the signed message is deterministic and testable.
- `_make_request` returns an outcome (`result`, `renew-token` or `error`)
  instead of raising, renewing, committing and retrying; the caller runs that
  loop and archives the user when `deactivateUser` is true.
- `handleProxyResponse` does not mutate its input: Odoo pops `proxy_error`
  from the result, the port returns a copy without it.
- Translated texts become English strings or message builders; Odoo wraps
  them with `_` in the user language.
- JS numbers do not carry Python's int/float distinction: the signed body
  re-serializes an integral number as an int (`1.0` becomes `1`), and integers
  beyond 2^53 lose precision. This only matters if a caller puts such values
  in the request params.

## Unknown

- The real server responses and `proxy_error` codes: only the branches in the
  source are ported, not every code the proxy can send.
- Whether a proxy type missing from the url map is a configuration bug: Odoo
  lets the KeyError traceback stand, the port keeps it as a throw.
- The exact behavior of `certificate.key` (RSA generation, signing and
  decryption) is not in this package; no ledger entry claims it.
