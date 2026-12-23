# Taiwan ECPay e-invoicing website sale (l10n_tw_edi_ecpay_website_sale)

`packages/addon-l10n-tw-edi-ecpay-website-sale` ports the pure, DB-free
behavior of Odoo 20's ECPay e-invoice bridge for the website checkout. Its
public entry point is `packages/addon-l10n-tw-edi-ecpay-website-sale/index.ts`;
every implementation file in `lib/` stays private. Functions take plain
values: no recordset, ORM, database, HTTP request or session, view or access
rule is involved. Odoo's `False` and `None` are kept as `false` and
`undefined` in the value dictionaries, so the written values and the branch
decisions match.

Status is per item, not general parity. **Ported** means the rewrite decides
what the Odoo method decides; **Gap** means a known difference; **Out of
scope** means the ORM, request, UI or data part is not ported.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_tw_edi_ecpay_website_sale/`, with its parents
`l10n_tw_edi_ecpay_sale/` and `l10n_tw_edi_ecpay/`).

## Method mapping

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `res.partner.l10n_tw_edi_require_paper_format` field | `models/res_partner.py:7-10` | `REQUIRE_PAPER_FORMAT_FIELD` | **Out of scope** for storage, label and help; the field name is exported as the constant the commercial-fields port appends. |
| `_commercial_fields` | `models/res_partner.py:12-14` | `addRequirePaperFormatCommercialField` | **Ported, verified**: appends the field to a copy of the super list, without deduplication (Odoo does not deduplicate either). `tests/partner.test.ts`. |
| `website.checkout.step._validate_completion` | `models/website_checkout_step.py:9-12` | `validateCheckoutStepCompletion` | **Ported, verified**: only `/shop/l10n_tw_invoicing_info` is dispatched to its check; any other step returns `undefined` (Odoo falls through to `super()`, which is the caller's). `tests/checkout.test.ts`. |
| `_check_l10n_tw_invoicing_info_completion` | `models/website_checkout_step.py:14-20` | `checkInvoicingInfoCompletion` | **Ported, verified**: returns the step href only when ECPay is enabled, no paper copy is required and neither a carrier type nor a love code is set. No fiscal-country check, as in Odoo. `tests/checkout.test.ts`. |
| `website._get_breadcrumb_checkout_steps_domain` | `models/website.py:10-17` | `shouldExcludeInvoicingInfoStep`, `addInvoicingInfoBreadcrumbDomain` | **Ported, verified**: the invoicing-info step leaf is excluded unless ECPay is enabled and no paper copy is required. The base domain is modeled as conjunctive leaves; see gaps. `tests/checkout.test.ts`. |
| `_is_ecpay_enabled` (parent dependency) | `l10n_tw_edi_ecpay/models/res_company.py:14-17` | `isEcpayEnabled` | **Ported**: all three credentials are set. The parent addon package owns the same decision; this package is standalone in its wave, so it repeats it. `sudo()` and the recordset are the caller's. |
| `_reformat_phone_number` (parent dependency) | `l10n_tw_edi_ecpay/models/account_move.py:381-411` | `reformatPhoneNumber` | **Ported**: a leading `+` and the prefix up to the first space become `0`, then everything that is not a digit or `+` is removed. Repeated from the parent package for the same reason. `tests/address.test.ts`. |
| `_is_valid_mobile_barcode` | `controllers/main.py:17-24` | `mobileBarcodeCheckPayload`, `isMobileBarcodeValid` | **Ported**: the `/CheckBarcode` body and the `RtnCode == 1 and IsExist == "Y"` decision; the HTTP call and AES envelope are out of scope. `tests/carrier.test.ts`. |
| `_is_valid_tax_id` | `controllers/main.py:26-33` | `taxIdCheckPayload`, `isTaxIdValid` | **Ported**: the `/GetCompanyNameByTaxID` body and `RtnCode == 1 and CompanyName`. Odoo returns the company name itself; the boolean is returned here because the JSON-RPC client only tests truthiness. `tests/carrier.test.ts`. |
| `_is_valid_love_code` | `controllers/main.py:35-42` | `loveCodeCheckPayload`, `isLoveCodeValid` | **Ported**: the `/CheckLoveCode` body and the `RtnCode == 1 and IsExist == "Y"` decision. `tests/carrier.test.ts`. |
| `_get_render_context` | `controllers/main.py:44-54` | `buildInvoicingInfoRenderContext` | **Ported, verified**: `[('0', '')] + selection`, `l10n_tw_show_extra_info: True`, errors or `{}`, and the post URL. `website_sale_order` is the caller's record. `tests/invoicing-info.test.ts`. |
| GET route `l10n_tw_invoicing_info_get` | `controllers/main.py:56-75` | `invoicingInfoPageDefaults` | **Ported in part**: the `default_vals` builder; the checkout-progress redirect, `_get_checkout_step_values` and `request.render` are request/ORM work and out of scope. `tests/invoicing-info.test.ts`. |
| POST route `l10n_tw_invoicing_info_post` | `controllers/main.py:77-137` | `invoicingInfoFormValues`, `validateInvoicingInfoForm`, `invoicingInfoWriteValues`, `buildInvoicingInfoRenderContext` | **Ported decisions, verified**: field extraction, the error dictionary and the five write values; the order write, redirect and render are the caller's. `tests/invoicing-info.test.ts`. |
| `check_mobile_barcode` JSON-RPC route | `controllers/main.py:139-146` | - | **Out of scope**: the route, `CustomerPortal._document_check_access` and the 404. Its decision is `isMobileBarcodeValid`. |
| `check_love_code` JSON-RPC route | `controllers/main.py:148-154` | - | **Out of scope**: the same access and 404 handling. Its decision is `isLoveCodeValid`. |
| `_prepare_address_form_values` | `controllers/main.py:156-167` | `prepareAddressFormEcpayValues` | **Ported, verified**: the partner flag is added only with a partner, a TW fiscal country and enabled ECPay; the base rendering values are the caller's. `tests/partner.test.ts`. |
| `_validate_address_values` | `controllers/main.py:169-188` | `validateAddressValues` | **Ported, verified**: billing and TW ECPay only; phone reformat plus digit check; B2B VAT missing and ECPay-rejected. The base sets and messages are passed in and copied. `tests/address.test.ts`. |
| `_create_or_update_address` | `controllers/main.py:190-237` | `planAddressEcpayValues` | **Ported as a plan, verified**: B2B always requires a paper copy, B2C follows the form option "1"; the company-contact create/write values, the B2C partner flag and the order print flag are decided. The ORM writes are the caller's. `tests/partner.test.ts`. |
| `EdiInvoicingInfo.setup` | `static/src/js/edi_invoicing_info.js:77-111` | `setupInvoicingInfoState` | **Ported, verified**: the initial flags, the copy of the server-rendered visibility and the carrier type "3" validate button. DOM reads are the caller's. `tests/invoicing-info-frontend.test.ts`. |
| `onChangeDonateCheckbox` | `static/src/js/edi_invoicing_info.js:120-129` | `onDonateCheckboxChange` | **Ported, verified**: love-code block, validate/re-enter buttons, regex-disabled validate and hidden carrier block. `tests/invoicing-info-frontend.test.ts`. |
| `onChangeCarrierType` | `static/src/js/edi_invoicing_info.js:131-163` | `onCarrierTypeChange` | **Ported, verified**: per-type visibility, placeholders and validate/re-enter state, editable number input and reset valid flag. The unused second placeholder is kept in state. `tests/invoicing-info-frontend.test.ts`. |
| `onInputCarrierNumber` | `static/src/js/edi_invoicing_info.js:165-174` | `onCarrierNumberInput` | **Ported, verified**: certificate format sets the valid flag, mobile barcode format enables validate, other types change nothing. `tests/invoicing-info-frontend.test.ts`. |
| `onInputLoveCode` | `static/src/js/edi_invoicing_info.js:176-180` | `onLoveCodeInput` | **Ported, verified**: typing resets validity and enables validate by the love-code regex. `tests/invoicing-info-frontend.test.ts`. |
| `onClickValidateCarrierNumber` | `static/src/js/edi_invoicing_info.js:182-205` | - | **Out of scope** for the RPC and the warning dialogs; the validity transition it calls is `setCarrierNumberValidity`. The dialog texts stay untranslated. |
| `onClickValidateLoveCode` | `static/src/js/edi_invoicing_info.js:207-231` | - | **Out of scope** for the RPC and dialogs; the transition is `setLoveCodeValidity`. |
| `setCarrierNumberValidity` | `static/src/js/edi_invoicing_info.js:233-238` | `setCarrierNumberValidity` | **Ported, verified**: valid shows re-enter instead of validate and makes the input readonly. `tests/invoicing-info-frontend.test.ts`. |
| `setLoveCodeValidity` | `static/src/js/edi_invoicing_info.js:240-245` | `setLoveCodeValidity` | **Ported, verified**: the same transition for the love code. `tests/invoicing-info-frontend.test.ts`. |
| `address.js _onChangeCompanyName` | `static/src/js/address.js:16-25` | `requirePaperFormatFieldVisible` | **Ported, verified**: the paper-format select is hidden while a company name is typed and shown when it is cleared, only when the field is rendered. `tests/invoicing-info-frontend.test.ts`. |
| `invoicing_info.js` submit interaction | `static/src/js/invoicing_info.js:5-15` | - | **Out of scope**: DOM event binding and form submission. |
| Templates (invoicing-info page, address paper-format field) | `views/templates.xml:4-135` | - | **Out of scope**: QWeb rendering and view expressions. The address field's `t-if` condition is a view expression even though it mirrors the ported decisions. |
| Data (checkout step record) | `data/data.xml:3-12` | `INVOICING_INFO_STEP_HREF` | **Out of scope** for record loading; the href is the constant both models test. |
| Manifest | `__manifest__.py:3-30` | - | **Out of scope**: installation, assets, `auto_install` and the post-init hook. |
| Translations | `i18n/` | - | **Out of scope**: i18n; the English source strings are returned untranslated. |
| Odoo test `test_validate_customer_info_error` | `tests/test_l10n_tw_edi_website_sale.py:33-35`, tour `static/tests/tours/test_checkout.js:6-81` | `tests/address.test.ts` | **Ported as expectations**: `123+456+789` fails the phone check, and a B2B address with `123456789` fails the ECPay tax-id check. |
| Odoo test `test_checkout_b2c_carrier` | `tests/test_l10n_tw_edi_website_sale.py:37-45`, tour `static/tests/tours/test_checkout.js:83-157` | `tests/invoicing-info.test.ts` | **Ported as expectations**: carrier type "4" with numbers "123" and "456" are written. |
| Odoo test `test_checkout_b2c_love_code` | `tests/test_l10n_tw_edi_website_sale.py:47-54`, tour `static/tests/tours/test_checkout.js:159-229` | `tests/invoicing-info.test.ts` | **Ported as expectations**: donation mode writes love code "123". |
| Odoo test `test_checkout_b2b` | `tests/test_l10n_tw_edi_website_sale.py:56-63`, tour `static/tests/tours/test_checkout.js:231-284` | `tests/partner.test.ts` | **Ported as expectations**: a B2B company name makes the order `l10n_tw_edi_is_print` true. |
| Odoo test `test_checkout_b2c_mobile_barcode` | `tests/test_l10n_tw_edi_website_sale.py:65-73`, tour `static/tests/tours/test_checkout.js:286-363` | `tests/invoicing-info.test.ts`, `tests/carrier.test.ts` | **Ported as expectations**: carrier type "3" and the barcode "/1234567" are written after ECPay accepts the barcode. |

## Known gaps and differences

- The breadcrumb domain: Odoo builds a `Domain` AST. This port represents the
  checkout domain as a conjunction of leaves and appends the
  `step_href != '/shop/l10n_tw_invoicing_info'` leaf, which is the same logical
  AND for that shape; an arbitrary boolean domain tree is not modeled.
- `isTaxIdValid` returns a boolean. Odoo returns the company name string (a
  truthy `and` result); both drive the same branch.
- The ECPay `RtnCode == 1` comparisons use strict JavaScript equality. Python
  also treats `True` and `1.0` as equal to 1; the service returns an integer.
- `invoicingInfoWriteValues` normalizes missing or empty form values to
  `false`. Odoo writes `None` or `''`; both store an empty Char.
- `validateAddressValues` returns copies of the base sets and message list.
  Odoo mutates the values returned by `super()`.
- `planAddressEcpayValues` only decides the writes. The create-versus-write ORM
  call and the partner/order writes are the caller's.
- The interaction functions are reducers over a plain state object. DOM reads
  and writes, debouncing, RPC calls, dialogs and translations are not modeled.
- `isEcpayEnabled` and `reformatPhoneNumber` duplicate parent-package helpers
  because the parent addon package is not present in this wave worktree.
- Multi-record iteration: Odoo methods run per record; each function decides
  one record and the caller loops.
- Company, partner and order are plain values. `sudo()`, access rules, caches,
  context and stored recomputation are not modeled.
- Odoo assigns `carrierNumberPlaceholder2` for types "4"/"5", but the template
  binds the second number input to `carrierNumberPlaceholder`. The state keeps
  both assignments; the view is out of scope.

## Verified versus unknown

Verified by the tests under
`packages/addon-l10n-tw-edi-ecpay-website-sale/tests/`:

- The checkout completion and breadcrumb truth tables, including the missing
  fiscal-country check.
- The three carrier request payloads and ECPay response decisions.
- The invoicing-info page defaults, POST validation branches, the five write
  values and the render context.
- The address phone and VAT checks plus their billing/country/credentials
  gates.
- The commercial field, the address-form flag and the B2B/B2C paper-format
  plan.
- Every frontend interaction state transition and regex.

Unknown or not claimed:

- ORM storage, `@api.depends` wiring, access rules, `sudo()` and
  recomputation order.
- HTTP routes, request handling, redirects, rendering and JSON-RPC.
- The DOM behavior of the interactions, ECPay responses beyond the mocked
  shapes, dialogs and translations.
- The rendered templates and the real ECPay service.

## Registration

The package is a Bun workspace member (`packages/*`). It imports no other
package, so `.dependency-cruiser.cjs` needs no addon tier and there is no
shared-package dependency to declare.

## Evidence

- `packages/addon-l10n-tw-edi-ecpay-website-sale/tests/`: 6 files, 71 tests,
  169 expects.
- `bun check` in the package: no type errors (14 files).
- `bun test` in the package: 71 pass, 0 fail.
- `bun fmt --check .` and `bun lint .` in the package: clean.
- `depcruise packages`: no dependency violations; no addon tier is declared.