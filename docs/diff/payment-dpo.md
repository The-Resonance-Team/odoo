# Payment DPO

## Scope

Odoo 20 `payment_dpo` integrates DPO Pay (API v6) into the generic payment
framework with the redirection flow. This slice adds the pure behavior in
`packages/addon-payment-dpo`: one root entry point,
`packages/addon-payment-dpo/index.ts`, with `lib/` private. Tests import only
that root file. The package sits in tier 1 of `.dependency-cruiser.cjs`
because it imports no other addon; `payment` itself is not ported, so the two
Odoo helpers the addon calls (`odoo.tools.urls.urljoin` and
`payment.utils.split_partner_name`) are ported locally with it.

The port covers `const.py`, the pure decisions of
`models/payment_provider.py`, `models/payment_transaction.py` and
`controllers/main.py`, plus those support helpers. Recordsets, ORM fields,
HTTP requests, the payment page, XML views, data files, hooks, translations,
logging and DML stay in the caller.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`. Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-payment-dpo` and unit-tested; it
does not mean the ORM wiring, HTTP controller, SQL, access rules, payment page
or DML around it are ported.

## Method mapping

### `const.py`

| Odoo 20 value | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `PAYMENT_STATUS_MAPPING` | `5-11` | `PAYMENT_STATUS_MAPPING` | **Ported, verified**: the exact five buckets (`pending` 003/007, `authorized` 001/005, `done` 000/002, `cancel` 900/901/902/903/904/950, `error` 801/802/803/804) and no code in two buckets (`const.test.ts`). |
| `DEFAULT_PAYMENT_METHOD_CODES` | `14` | `DEFAULT_PAYMENT_METHOD_CODES`, `getDefaultPaymentMethodCodes` | **Ported, verified**: card and mobile as a set; order carries no meaning (`const.test.ts`, `provider.test.ts`). |
| `PAYMENT_METHODS_MAPPING` | `17` | `PAYMENT_METHODS_MAPPING`, `getPaymentMethodCode` | **Ported, verified**: card→CC, mobile→MO, unknown code→null (`const.test.ts`, `transaction.test.ts`). |

### `payment.provider` (`models/payment_provider.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `code`, `dpo_service_ref`, `dpo_company_token` fields | `16-23` | none | **Out of scope**: schema and storage. `DPO_PROVIDER_CODE` carries the code value the decisions branch on. |
| `_get_default_payment_method_codes` | `27-32` | `getDefaultPaymentMethodCodes` | **Ported, verified**: card and mobile for DPO, null for another provider so the caller falls back to the generic default (`provider.test.ts`). |
| `_build_request_url` | `36-40` | `buildRequestUrl` | **Ported, verified**: the v6 base URL for DPO (the endpoint is ignored), null for another provider (`provider.test.ts`). |
| `_build_request_headers` | `42-46` | `buildRequestHeaders` | **Ported, verified**: `Content-Type: application/xml; charset=utf-8` for DPO, null for another provider (`provider.test.ts`). |
| `_parse_response_content` | `48-54` | `parseResponseContent` | **Ported, verified**: root children as tag→text, null text for empty elements, last duplicate wins, CDATA and entities decoded, whitespace kept, another provider null, malformed XML throws (`provider.test.ts`). The HTTP response object and UTF-8 decoding are the caller's. The parser is `lib/xml.ts`, a subset of ElementTree (see Gaps). |

### `payment.transaction` (`models/payment_transaction.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_specific_rendering_values` | `18-35` | `getSpecificRenderingValues` | **Ported, verified** against `test_no_item_missing_from_rendering_values`: the payment page URL, GET method and token url param, plus a null token after a failed token creation and a null result for another provider (`transaction.test.ts`). |
| `_dpo_create_token` payload | `47-78` | `buildTokenPayload`, `splitPartnerName`, `formatServiceDate`, `getPaymentMethodCode` | **Ported, verified**: the exact XML for a full input, the UTC `YYYY/MM/DD HH:MM` service date, an unmapped method as `None`, an empty Char as `False`, empty optional fields and no XML escaping, faithful to the f-string source (`transaction.test.ts`). |
| `_dpo_create_token` API call and reference save | `80-88` | none | **Out of scope**: HTTP request, `_set_error` on `ValidationError`, provider reference write. |
| `_extract_reference` | `90-95` | `extractReference` | **Ported, verified** against `test_search_by_reference_returns_tx` for the `CompanyRef` read; a missing reference is null and another provider null. The generic search by reference is the caller's (`transaction.test.ts`). |
| `_apply_updates` | `97-127` | `planPaymentUpdate` | **Ported, verified** against `test_apply_updates_confirms_transaction` and per bucket: pending, authorized and done both setting done, cancel, the known error message with code and explanation, the unknown-status warning decision and `None` interpolation for a missing status or explanation (`transaction.test.ts`). The state write, warning log and translation are the caller's. |
| `_extract_amount_data` | `129-136` | `extractAmountData` | **Ported**, verified for a numeric amount with currency, missing values and a non-numeric amount (`transaction.test.ts`). Odoo's `float()` raising differs (see Gaps). |

### `DPOController` (`controllers/main.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_return_url` | `15` | `DPO_RETURN_URL` | **Ported, verified**: the exact route (`controller.test.ts`), composed with the provider base URL by `joinUrl`. |
| `dpo_return_from_checkout` | `17-27` | none | **Out of scope**: HTTP route, request data logging and the status redirect. |
| `_verify_and_process` decision | `30-55` | `planVerifyAndProcess`, `buildVerifyTokenPayload`, `mergeVerifiedData` | **Ported, verified**: no transaction, a mismatching token, a missing token against a stored one, an empty stored token skipping the check, and the verify payload for a matching token (`controller.test.ts`). Odoo's `test_redirect_notification_triggers_processing` asserts the route calls this decision once; the HTTP call count is out of scope. The transaction search and company token are caller inputs. |
| `_verify_and_process` API call and record | `55-60` | none | **Out of scope**: the HTTP call, `ValidationError` logging and `_record`. `data.update(verified_data)` is ported as `mergeVerifiedData`. |

### Support helpers called by the addon

| Odoo 20 helper | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `odoo.tools.urls.urljoin` | `odoo/tools/urls.py:20-72` | `joinUrl` | **Ported**, verified for the source docstring cases, relative joins, absolute extras that agree or not, host mismatch, dot segments (including `%2e%2e`), backslash-prefixed hosts, slash normalization and a scheme-less base (`url.test.ts`). Differences are listed in Gaps. |
| `payment.utils.split_partner_name` | `addons/payment/utils.py:231-242` | `splitPartnerName` | **Ported**, verified for one word, several words and collapsed whitespace (`transaction.test.ts`). The empty-name difference is in Gaps. |

## Verified versus unknown

**Verified** by the five test files of `packages/addon-payment-dpo/tests/`
(74 tests): the status buckets and method maps, provider defaults and request
helpers, XML response parsing, URL joining, rendering values, token payload,
reference and amount extraction, the payment update decision for every status
bucket and the redirect verify plan. Expected values are transcribed from the
Odoo source and the named Odoo tests; no differential run against a live Odoo
or the real DPO API is included.

**Unknown**: the real DPO API response shapes beyond the modeled XML subset;
the provider's actual `Result` codes beyond `const.py`; ORM compute/store
wiring, access rules, views, data and the payment page; HTTP error handling,
retries and logging; translated messages (the port keeps the English source
text); and Python's exact float formatting, which the caller supplies as the
`amount` string.

## Gaps

- **Storage and controller surface**: provider fields, the `code` selection
  addition, the post-init/uninstall hooks, views, payment method/provider data,
  i18n, assets and the HTTP route are not ported. `DPO_PROVIDER_CODE`,
  `DPO_RETURN_URL` and the request constants are exported so a future app
  layer can wire them.
- **Amount formatting**: `buildTokenPayload` takes the amount as a string.
  Odoo interpolates `self.amount` (a float, e.g. `100.0`); the caller must
  format it with Python-compatible float notation.
- **`extractAmountData`**: Odoo calls `float(amount)`, which raises
  `TypeError` for a missing amount and `ValueError` for a non-numeric one. The
  port returns null for missing/empty and `NaN` for non-numeric values.
- **`splitPartnerName('')`**: Odoo raises `IndexError`; the port returns
  `['', '']`.
- **`joinUrl`**: non-string arguments throw `TypeError` instead of Odoo's
  `AssertionError`; malformed percent escapes are left undecoded instead of
  raising; `urlsplit`'s control-character cleanup is not modeled.
- **XML parser**: `lib/xml.ts` models the subset the addon observes (single
  root, leading text, CDATA, comments, processing instructions, predefined and
  numeric entities). Element tails, namespaces, DTD entities and expat's exact
  error messages are not modeled; malformed input throws a generic `Error`.
- **`_dpo_create_token` failures**: the `ValidationError` branch that sets the
  transaction error and returns no token is represented only by
  `getSpecificRenderingValues(..., null)`; there is no error-message helper.
- **`_apply_updates` authorized codes**: the port follows the Odoo 20 source
  and sets done for the `authorized` bucket too; the Odoo test suite only
  asserts the `done` bucket.