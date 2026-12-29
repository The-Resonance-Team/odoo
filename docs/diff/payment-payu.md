# Payment PayU

## Scope

Odoo 20 `payment_payu` is a payment provider addon: it adds the `payu` code and
two credential fields to `payment.provider`, builds the signed redirect form
payload for `payment.transaction`, maps PayU callback data onto transaction
state, and handles the PayU OAuth onboarding. Its Python side is
`const.py`, `models/payment_provider.py`, `models/payment_transaction.py` and
two controllers; there is no JavaScript behavior in the addon.

The `payment` base addon is not ported in this rewrite, so this slice keeps only
what is pure and database-free: the constants and selection maps, the SHA-512
signature, the URL/header/error helpers, the redirect payload, the callback
decisions and the onboarding value builders. This behavior lives in
`packages/addon-payment-payu`: one root entry point,
`packages/addon-payment-payu/index.ts`; `lib/` is private and the tests import
only the root file.

`addon-payment-payu` imports no other addon, so it sits in tier 1 of
`.dependency-cruiser.cjs` (`.dependency-cruiser.cjs` `ADDON_TIERS`).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/payment_payu/` unless stated otherwise). Line numbers
are that checkout's.

"Ported, verified" means the pure body is in `addon-payment-payu` and a unit
test asserts it; it does not mean the ORM wiring, HTTP routes or DML around it
is ported.

## Method mapping

### Constants (`const.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| URL and route constants | `5-11` | `PAYU_OAUTH_URL`, `PAYU_OAUTH_RETURN_ROUTE`, `PAYU_PARTNER_API_URL`, `PAYU_PAYMENT_API_LIVE_URL`, `PAYU_PAYMENT_API_TEST_URL`, `PAYU_PAYMENT_RETURN_ROUTE`, `PAYU_WEBHOOK_ROUTE` | **Ported, verified** through the URL builders (`tests/provider.test.ts`, `tests/transaction.test.ts`, `tests/onboarding.test.ts`). |
| `SUPPORTED_CURRENCIES` | `17` | `PAYU_SUPPORTED_CURRENCIES` | **Ported, verified**: INR only (`tests/provider.test.ts`). |
| `DEFAULT_PAYMENT_METHOD_CODES` | `20` | `PAYU_DEFAULT_PAYMENT_METHOD_CODES` via `payuDefaultPaymentMethodCodes` | **Ported, verified**: card, netbanking, upi (`tests/provider.test.ts`). |
| `PAYMENT_METHODS_MAPPING` | `23-31` | `PAYU_PAYMENT_METHODS_MAPPING` | **Ported, verified**: used by the redirect payload (`tests/transaction.test.ts`). |
| `PAYMENT_METHODS_RESPONSE_MAPPING` | `33-39` | `PAYU_PAYMENT_METHODS_RESPONSE_MAPPING` | **Ported, verified**: inverted by `mapPayuPaymentMethodCode` (`tests/transaction.test.ts`). |
| `SIGNATURE_KEYS` | `42-83` | `PAYU_SIGNATURE_KEYS` | **Ported, verified** by the two Odoo signature vectors (`tests/signature.test.ts`). |
| `PAYMENT_STATUS_MAPPING` | `85-89` | `PAYU_PAYMENT_STATUS_MAPPING` | **Ported, verified**: pending/success/failure decisions (`tests/transaction.test.ts`). |

### `payment.provider` (`models/payment_provider.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `code` selection, `payu_key_id`, `payu_merchant_salt` | `17-21` | `PAYU_PROVIDER_CODE`, `PAYU_CREDENTIAL_FIELDS` | **Ported (names only)**: the fields themselves are storage in the unported `payment` base; the constant is asserted by the credential tests. |
| `_check_payu_credentials_are_set_if_live` | `26-38` | `missingPayuCredentials` | **Ported, verified**: returns the missing credential fields instead of raising; empty when not live or both set (`tests/provider.test.ts`). No Odoo test; derived from the source. |
| `_get_supported_currencies` | `42-49` | `filterPayuSupportedCurrencies` | **Ported, verified** (`tests/provider.test.ts`). The currency recordset filter is the caller's. |
| `_get_default_payment_method_codes` | `53-58` | `payuDefaultPaymentMethodCodes` | **Ported, verified** (`tests/provider.test.ts`). |
| `action_start_onboarding` | `62-91` | `buildPayuOnboardingUrl`, `checkPayuOnboardingCurrency` | **Ported, verified** for the currency guard and the OAuth URL with `urlencode` semantics (`tests/onboarding.test.ts`). `request.csrf_token()`, the `RedirectWarning`, the action dict and the unused `menu_id` are the caller's. No Odoo test; derived from the source. |
| `_get_reset_values` | `93-98` | `payuResetValues` | **Ported, verified** (`tests/provider.test.ts`). |
| `_payu_generate_signature` | `102-116` | `generatePayuSignature` | **Ported, verified** with Odoo's incoming and outgoing expected signatures (`tests/signature.test.ts`, from `tests/test_payment_provider.py:10-28`). |
| `_build_request_url` | `120-142` | `buildPayuRequestUrl` | **Ported, verified**: proxy, partner-token, live and test precedence (`tests/provider.test.ts`). The non-PayU `super()` branch is the caller's. Uses a port of `odoo.tools.urls.urljoin` (`lib/urls.ts`). |
| `_build_request_headers` | `144-150` | `buildPayuRequestHeaders` | **Ported, verified** (`tests/provider.test.ts`). |
| `_parse_response_error` | `152-156` | `parsePayuErrorResponse` | **Ported, verified**: returns `error_description` or null (`tests/provider.test.ts`). The HTTP response object is the caller's. |

### `payment.transaction` (`models/payment_transaction.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_specific_rendering_values` | `16-50` | `buildPayuRenderingValues` | **Ported, verified** for a PayU transaction: the return/webhook URLs, split partner name, full payload and hash, and the payment API URL (`tests/transaction.test.ts`; payload hash checked against an independent Python hashlib value). `get_base_url`, the partner fields and the non-PayU `super()` branch are the caller's. Odoo test: `tests/test_payment_transaction.py:14-40`. |
| `_extract_reference` | `53-57` | `extractPayuReference` | **Ported, verified**: `txnid`, null when missing (`tests/transaction.test.ts`). The provider-code dispatch is the caller's. Odoo test: `:42-45`. |
| `_extract_amount_data` | `59-67` | `extractPayuAmountData` | **Ported, verified**: float amount plus the transaction currency code fallback (`tests/transaction.test.ts`). Invalid amounts throw like `float()`. Odoo test: `:47-52`. |
| `_apply_updates` | `69-108` | `applyPayuPaymentData`, `mapPayuPaymentMethodCode` | **Ported, verified** as a decision: provider reference, CC/DC collapse, response-code mapping, pending/done/error/unknown state, error code and explanation (`tests/transaction.test.ts`). The `_set_*` writes and the `payment.method` recordset lookup (keeping the current method when none matches) are the caller's. Odoo tests: `:54-67`. |

### Controllers

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `payu_return_from_checkout` route and body | `controllers/main.py:16-44` | `checkPayuSignature` | **Partial**: the signature-check decision (`:40-42`) is ported and tested (`tests/signature.test.ts`); the HTTP route, `_search_by_reference`, `_record` and the redirect are gaps. Odoo test: `tests/test_processing_flows.py:42-49` (signature check). |
| `payu_webhook` route and body | `controllers/main.py:46-61` | `checkPayuSignature` | **Partial**: the same decision (`:56-58`) is ported and tested; the JSON response and transaction processing are gaps. Odoo test: `tests/test_processing_flows.py:51-57`. |
| `payu_return_from_authorization` | `controllers/onboarding.py:25-84` | `parsePayuAuthorizationReturn`, `checkPayuOnboardingProvider`, `buildPayuProviderRedirectUrl`, `buildPayuAccessTokenPayload`, `buildPayuCredentialEndpoint`, `extractPayuOAuthCredentials`, `buildPayuCredentialsWriteValues`, `buildPayuAuthorizationErrorContext` | **Partial**: the pure data extraction, provider check, URL/payload builders and credential write values are ported and tested (`tests/onboarding.test.ts`). CSRF validation (`request.validate_csrf`), the ORM browse/write, the HTTP requests and the template render are gaps. No Odoo test. |
| `post_init_hook`, `uninstall_hook` | `__init__.py:6-12` | none | **Gap**: `setup_provider`/`reset_payment_provider` are ORM setup in the unported `payment` base. |

### Data, views and assets

| Odoo 20 artifact | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Payment method records and brands | `data/payment_method_data.xml` | only the code maps in `const.py` | **Out of scope**: seed records (names, sequences, country/currency relations, images). The pure code mappings are ported from `const.py`. |
| Provider record, neutralize SQL | `data/payment_provider_data.xml`, `data/neutralize.sql` | `payuResetValues` covers the credential clearing | **Out of scope**: storage records and SQL. |
| Provider form and redirect template | `views/payment_provider_views.xml`, `views/payment_payu_templates.xml` | none | **Out of scope**: QWeb views and translation. |
| Static description assets | `static/description/` | none | **Out of scope**: assets. |

## Gaps

- The `payment` base addon is not ported: `payment.provider`, `payment.method`,
  `payment.transaction`, the processing pipeline (`_record`, `_process`,
  `_set_pending`/`_set_done`/`_set_error`), `verify_signature` raising
  `Forbidden`, and all HTTP controllers around PayU are missing. The pure
  decisions above are ported, but nothing calls them from a runtime yet.
- Storage for `payu_key_id` and `payu_merchant_salt`, the payment method seed
  records, the provider record, neutralizing and the views/templates are not
  ported.
- The OAuth exchange itself (HTTP calls to the PayU proxy and partner API) and
  CSRF validation are not ported; only their request/response value shapes are.
- `get_base_url()` and the request/session machinery are the caller's.
- The `_get_specific_rendering_values` / `_build_request_url` / `_extract_*`
  `super()` fallbacks for non-PayU providers are the caller's dispatch.

## Unknown

- Runtime parity with Odoo: no differential run. The addon's Odoo tests are
  ORM/HTTP tests; only the two signature vectors are pure, and they pass. The
  other ported helpers derive from the source.
- PayU's real callback payload shape beyond the fields the source reads
  (`status`, `amount`, `txnid`, `mihpayid`, `mode`, `error_Message`, `hash`,
  `udf1`-`udf10`): not established here.

## Intentional differences

- Checks return reason codes, field lists or state decisions instead of raising
  translated `ValidationError`/`RedirectWarning`/`Forbidden`; the caller renders
  the Odoo messages.
- `extractPayuOAuthCredentials` tolerates missing response levels and returns
  null, where Odoo would raise `AttributeError` on a present `None`.
- `splitPartnerName` raises an `Error` for an empty partner name where Python
  raises `IndexError`.
- `generatePayuSignature` stringifies like Python `str()` for strings, numbers,
  booleans, null and missing values, but a JS number cannot distinguish
  `5` from `5.0`: callers pass amounts as the exact PayU string.