# POS self order SMS

## Scope

Odoo 20 `pos_self_order_sms` (POS Self Order SMS) sends an SMS receipt to the
customer after a self-order is paid. It extends `pos.preset` with an SMS
receipt template and hooks `pos.order.action_pos_order_paid`. This slice adds
the pure behavior in `packages/addon-pos-self-order-sms`: one root entry
point, `packages/addon-pos-self-order-sms/index.ts`, with `lib/` private.
Tests import only that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-pos-self-order-sms` sits in tier 7, above tier 6. The Odoo manifest
depends on `pos_self_order` and `pos_sms`; neither package exists in this
repo, so the package declares no workspace dependency and the tier placement
records the intended dependency direction instead of an import. Do not place
it below tier 5 (where `addon-sms`/POS SMS concerns would live) or alongside
a tier that would allow it to be imported by `pos_self_order`/`pos_sms` if
they are added later.

Out of scope: the ORM super call and write, `action_sent_message_on_sms`
(provided by `pos_sms`), the `UserError` catch/logging wiring, preset seed
data (`data/preset_data.xml`), the view, the frontend asset
(`static/src/**`) and i18n.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/pos_self_order_sms/`). Line numbers are that
checkout's.

"Ported" means the pure decision is in `addon-pos-self-order-sms` and
unit-tested; it does not mean the ORM wiring, SMS send or UI is ported.

## Method mapping

### `pos.order` (`models/pos_order.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `action_pos_order_paid` | `13-21` | `planSelfOrderSmsReceipt`, `formatSelfOrderSmsReceiptWarning` | **Partially ported**: the send condition is ported exactly (source in `('mobile', 'kiosk')`, a truthy `mobile`, and a preset `sms_receipt_template_id`) and returns the mobile/template/order identity needed by the caller. The warning message format is ported. Gaps: the `super()` call, `action_sent_message_on_sms` (a `pos_sms` method), the `UserError`-only catch (other exceptions propagate in Odoo) and the logger are the caller's. Evidence: `tests/self-order-sms.test.ts`, 7 tests, derived from the source and `tests/test_self_order_sms_receipt.py::test_sms_receipt_sent_for_self_order`. |

### `pos.preset` (`models/pos_preset.py`)

| Odoo 20 method / field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `sms_receipt_template_id` | `9-14` | `SMS_RECEIPT_TEMPLATE_FIELD`, `SMS_RECEIPT_TEMPLATE_MODEL` | **Ported** for the field identity and its model domain (`('model', '=', 'pos.order')`). The Many2one relation, help text and storage are schema concerns outside this pure port. Evidence: `tests/self-order-sms.test.ts`. |
| `_load_pos_self_data_fields` | `17-19` | `extendPosSelfDataFields` | **Ported**: appends `sms_receipt_template_id` to the super field list without mutating it. The `super()`/config argument are the caller's. Evidence: `tests/self-order-sms.test.ts`, 2 tests. |

### Data / view / asset

| Odoo 20 artifact | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `data/preset_data.xml` | `pos_restaurant.pos_takeout_preset`, `pos_restaurant.pos_delivery_preset` set `sms_receipt_template_id` to `pos_sms.sms_template_data_point_of_sale` (noupdate) | none | **Out of scope**: seed data wiring; the preset/template records do not exist in this package. |
| `views/pos_preset_views.xml` | preset form field | none | **Out of scope**: UI. |
| `static/src/**/*` asset | manifest `pos_self_order.assets` | none | **Out of scope**: frontend. |
| `i18n/*` | translations | none | **Out of scope**: translations. |

## Verified versus unknown

**Verified** by `packages/addon-pos-self-order-sms/tests/self-order-sms.test.ts`
(10 tests): the mobile/kiosk source gate, the falsy-mobile and missing-template
guards, the returned plan values, the warning message format, the template
field/model constants, and the field-list extension (including non-mutation).
Expected values are transcribed from the Odoo source and
`test_sms_receipt_sent_for_self_order`. No differential run against a live
Odoo is included.

**Unknown**:
- The runtime behavior of `action_sent_message_on_sms` (from `pos_sms`):
  template rendering, number formatting, IAP send, notification creation and
  queue. This package only decides whether to call it and with which inputs.
- The exact exception class boundary at runtime beyond Odoo's `UserError`
  catch; the port documents "UserError only" but cannot enforce the type.
- Whether `pos.order.mobile` can be empty string versus false in all call
  paths; the port treats any falsy mobile as absent, matching Odoo's truthy
  check.
- The `pos_self_order`/`pos_restaurant` preset data ids referenced by the
  XML data (takeout/delivery presets) and the `pos_sms` template xmlid.
- Frontend self-order behavior that reads `sms_receipt_template_id` from the
  loaded preset fields.

## Intentional differences

- Odoo's `False` is `null` and ids are `bigint`.
- The paid hook is represented as a pure plan (`planSelfOrderSmsReceipt`)
  instead of calling `super()` and sending SMS; the caller composes the ORM
  flow, the `pos_sms` send and the UserError-only warning.
- No workspace dependency is declared on `addon-pos-self-order` or
  `addon-pos-sms` because those packages are not present in this repo; the
  dependency is recorded here and in `.dependency-cruiser.cjs` tier placement.

## Evidence

- `odoo-old/addons/pos_self_order_sms/__manifest__.py`
- `odoo-old/addons/pos_self_order_sms/models/pos_order.py`
- `odoo-old/addons/pos_self_order_sms/models/pos_preset.py`
- `odoo-old/addons/pos_self_order_sms/tests/test_self_order_sms_receipt.py`
- `odoo-old/addons/pos_self_order_sms/data/preset_data.xml`
- The tests under `packages/addon-pos-self-order-sms/tests/`
