# POS QR payment test addon

`packages/addon-l10n-test-pos-qr-payment` ports the pure part of Odoo 20's
`l10n_test_pos_qr_payment` addon (Odoo 20 @ 67611077d3ee). The addon is a test
addon: `__manifest__.py` depends on `point_of_sale`, `account_qr_code_sepa`,
`l10n_be`, `l10n_ch`, `l10n_hk` and `l10n_br`, and ships only Python tests,
browser tours and unit-test JS. It has no models, data, views or controllers,
so what is ported is what its tests decide: the QR payment-method values each
localization selects, the payment-method constraint, the QR-value decision
chain the POS calls, and the nine transcribed scenarios.

The public entry point is `packages/addon-l10n-test-pos-qr-payment/index.ts`;
the implementation stays private under `lib/`. Recordsets, RPC, the POS
client, the tours, assets and translations are not ported, so no UI, database
or endpoint behavior is claimed. The payload builders it exercises are already
ported elsewhere (see below); this package composes them through their root
entry points and declares addon tier 7 in `.dependency-cruiser.cjs`.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases are
checked against the Odoo behavior; "Unknown" means no evidence.

| Odoo 20 method or data | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `pos.payment.method._check_payment_method` | `point_of_sale/models/pos_payment_method.py:388-399` | `checkPosPaymentMethod` | **Ported, verified** for a non-bank-QR type, a cash journal, a journal without bank account, a missing QR method and a bank eligibility error, in Odoo's order. Odoo raises ValidationError; the port returns the message. |
| `pos.payment.method._compute_qr` (`default_qr`) | `point_of_sale/models/pos_payment_method.py:423-433` | `defaultQrValue` | **Ported, verified** for a valid method (payload without amount, communication or debtor) and for the three failure fixtures (null). The field storage and compute wiring are out of scope. |
| `pos.payment.method.get_qr_code_value` | `point_of_sale/models/pos_payment_method.py:442-458` | `posQrCodeValue` | **Ported, verified** for the not-configured guard and the FPS payload the Odoo test asserts. The RPC call and the POS client are out of scope. |
| `res.partner.bank._build_qr_code_vals` | `account/models/res_partner_bank.py:185-224` | `buildPosQrCodeValue` | **Ported** for the four tested methods: eligibility, then field checks, then payload; the first error is returned instead of raised. |
| `res.partner.bank.build_qr_code_value` | `account/models/res_partner_bank.py:238-241` | `buildPosQrCodeValue` | **Ported**: the `.value` of the QR generation parameters; a URL/base64 report is not built. |
| QR method label in the error prefix | `account/models/res_partner_bank.py:204-205`, `:222-223`, `account_qr_code_emv/models/res_bank.py:146-151` | `qrMethodName`, `qrGenerationErrorMessage` | **Ported, verified** for `sct_qr`, `ch_qr` and `emv_qr` in HK, BR and a generic country. English source strings; translations are out of scope. |
| `pos.payment.method` QR fields | `point_of_sale/models/pos_payment_method.py:92-98` | `PosQrPaymentMethodValues`, `posQrPaymentMethodValues` | **Ported** as plain values (`name`, `payment_method_type`, `qr_code_method`, `type`). Field storage and the view are out of scope. |
| TestUiSEPA setup and tests | `tests/test_pos_qr_payment.py:9-65` | `POS_QR_SCENARIOS` entries for BE, `posQrPaymentMethodValues` | **Ported** as the bank/partner values and expected outcome. Product, user, POS config and payment-method records, `open_ui` and tours are out of scope. |
| TestUiCH setup and tests | `tests/test_pos_qr_payment.py:67-126` | `POS_QR_SCENARIOS` entries for CH | **Ported** the same way; the Swiss customer is a plain partner value. |
| TestUiHK setup and tests | `tests/test_pos_qr_payment.py:129-205` | `POS_QR_SCENARIOS` entries for HK | **Ported** the same way. `test_03`'s asserted FPS payload is a scenario `expectedValue` and is compared literally. |
| TestUIBR setup and tests | `tests/test_pos_qr_payment.py:208-262` | `POS_QR_SCENARIOS` entries for BR | **Ported** the same way. |
| `tests/common.py` setup | `tests/common.py:6-57` | the scenarios' bank and partner values | **Partly**: only QR-relevant values. The company QR flag, product, POS user, receivable/outstanding accounts, bank payment method and POS config are ORM setup, out of scope. |
| `static/tests/unit/data/pos_payment_method.data.js` | `static/tests/unit/data/pos_payment_method.data.js:1-21` | `PosQrPaymentMethodValues`, `defaultQrValue` | **Partly**: the QR method record's fields. `default_qr` is a static client fixture; the server-side compute is `defaultQrValue`. |
| `static/tests/unit/data/pos_config.data.js` | `static/tests/unit/data/pos_config.data.js:1-9` | none | **Out of scope**: POS config records and the fast-payment flags. |
| `static/tests/unit/service/pos_store.test.js` | `static/tests/unit/service/pos_store.test.js:1-20` | none | **Out of scope**: the fast-payment modal flow of the POS client. |
| Tours | `static/tests/tours/test_pos_payment_tour.js` | none | **Out of scope**: browser tour steps, dialogs and QR image display. |
| `__manifest__.py` | `__manifest__.py` | none | **Out of scope**: dependencies, assets and translations. |

## Ported QR builders this addon exercises

The addon implements no payload itself. The scenarios drive the already-ported
country builders:

- SEPA Credit Transfer: `@odoo/addon-account-qr-code-sepa`
  ([Account QR code SEPA](account-qr-code-sepa.md)).
- EMVCo base (TLV, CRC, field list): `@odoo/addon-account-qr-code-emv`
  ([Account QR code EMV](account-qr-code-emv.md)).
- Hong Kong FPS: `@odoo/addon-l10n-hk` ([Hong Kong localization](l10n-hk.md)).
- Brazil Pix: `@odoo/addon-l10n-br` ([Brazil localization](l10n-br.md)).
- Switzerland QR-bill: `@odoo/addon-l10n-ch`
  ([Switzerland localization](l10n-ch.md)).
- The `base.sepa_zone` country list is kept in `lib/sepa-zone.ts`
  (`SEPA_COUNTRY_CODES`), from
  `odoo/addons/base/data/res_country_data.xml:1747-1761`.

## Evidence

- `bun check` in the package: no type errors.
- `bun test` in the package: 33 pass, 0 fail, 93 `expect()` calls across
  `tests/payment-method.test.ts`, `tests/qr-value.test.ts` and
  `tests/scenarios.test.ts`.
- `bunx depcruise packages/addon-l10n-test-pos-qr-payment`: no dependency
  violations (entry-point boundaries and tier 7).
- The FPS literal in `tests` is `test_pos_qr_payment.py:200-204`'s expected
  string, character for character.

## Unknown

- The tour's JS arguments are not in this addon: the POS client passes the
  order amount and name. Only `test_03` pins them (4.8 and `Order 00042`). The
  other scenarios use 48 (10 x 4.8 Hand Bag) and `Order 00042` as stand-ins, so
  their payload strings are not Odoo-asserted, only their success/failure.
- Whether `SA4420000001234567891234` computes `account_type = 'iban'` in the
  test database (it depends on `base_iban`). The failure scenario sets `iban`
  and matches the non-SEPA IBAN message as a substring, so an additional
  account-type message would not change the result.
- The currency of each `setup_country` scenario is inferred from the
  localization (and the FPS vector's ISO code 344 for HKD); the addon does not
  state it.
- The POS client rendering, the QR image, the offline use of `default_qr` and
  the browser tours are not verified.

## Intentional differences

- Recordsets and ORM fields are plain input objects; Odoo's `False` is `null`.
- Methods that raise return the message instead; the caller decides to raise.
- Messages are the English source strings; translation happens in the caller.