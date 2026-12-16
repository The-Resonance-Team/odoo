# Stock SMS

## Scope

Odoo 20 `stock_sms` (Stock - SMS) sends the delivery confirmation SMS and
warns the user before validating a delivery when the company confirms
deliveries by text message. This slice adds the pure behavior in
`packages/addon-stock-sms`: one root entry point,
`packages/addon-stock-sms/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-stock-sms` sits in tier 5, above `addon-stock` (tier 3) and
`addon-sms` (tier 4), matching the `stock_sms` manifest dependencies
(`stock`, `sms`). The package declares no workspace dependency: the port
takes plain values, so the tier order, not an import, represents the Odoo
dependency.

Out of scope: views, data, i18n, the `confirm.stock.sms` wizard, the
post-init and uninstall hooks, and ORM/DML.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/stock_sms/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure decision is in `addon-stock-sms` and unit-tested; it
does not mean the ORM wiring, the wizard or the SMS send is ported.
`stock_sms` ships no tests, so every case derives from the source.

## Method mapping

### `stock.picking` (`models/stock_picking.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_pre_action_done_hook` | `10-16` | `planPreActionDoneHook` | **Ported** for the decision: the warning runs only when `super()` returned exactly True (`res is True`) and `skip_sms` is not in the context, and it opens the wizard only when `_check_warn_sms` selected pickings (:12-15). Building the wizard action is the caller's. Evidence: `tests/stock-picking.test.ts`, 5 tests. |
| `_check_warn_sms` | `18-29` | `selectWarnSmsPickings` | **Ported**: a picking warns when its company's SMS text validation is on, the picking type is outgoing, the partner has a phone, no test is running and the company has not received the warning yet (:21-28). The second `_get_text_validation('sms')` (:27) repeats :21, so one boolean carries both. The recordset union keeps input order. Evidence: `tests/stock-picking.test.ts`, 7 tests. |
| `_action_generate_warn_sms_wizard` | `31-44` | none | **Out of scope**: a window action that reads the view xmlid, creates the wizard and copies the context. The plan from `planPreActionDoneHook` carries the picking ids it would put in `pick_ids`. |
| `_send_confirmation_email` | `46-56` | `planConfirmationSms` | **Ported** for the selection and the per-picking send values: nothing in test mode, on demo install or with `skip_sms` (:48); every outgoing picking of an SMS-confirming company whose partner has a phone (:49) sends its company template (:52, read with sudo) to the partner (:55) with `put_in_queue=False` (:56). Gap: `_message_sms_with_template` (rendering, recipients, notification, send) is not ported; it is a gap of `addon-sms` (`docs/diff/sms-mail.md`), and `_notify_thread_by_sms` already takes `put_in_queue` (default False, `addons/sms/models/mail_thread.py:146-148`). The `super()` email confirmation is out of scope. Evidence: `tests/stock-picking.test.ts`, 6 tests. |

`_get_text_validation` is stock's predicate, not this addon's:
`bool(stock_text_confirmation and stock_confirmation_type == confirmation_type)`
(`addons/stock/models/res_company.py:235-237`, with the fields at :57-58).
The port takes it as a per-picking boolean.

### `res.company` (`models/res_company.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_default_confirmation_sms_picking_template` | `10-14` | none | **Out of scope**: the xmlid lookup (`env.ref(...).id`, False on ValueError) is ORM; there is no pure logic beyond returning the looked-up id. |
| `stock_sms_confirmation_template_id` | `16-20` | none | **Out of scope**: schema and storage. The domain `[('model', '=', 'stock.picking')]` is declarative. The send plans read the id as an input. |
| `has_received_warning_stock_sms` | `21` | none | **Out of scope**: schema; the warning plan reads it as an input and the wizard writes it. |

### `res.config.settings` (`models/res_config_settings.py`)

| Odoo 20 field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `stock_sms_confirmation_template_id` | `10-11` | none | **Out of scope**: a related field (`company_id.stock_sms_confirmation_template_id`, `readonly=False`) with no compute or inverse of its own; the related write is the ORM's. |

### Hooks (`__init__.py`)

| Odoo 20 function | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_assign_default_sms_template_picking_id` | `8-17` | none | **Out of scope**: the post-init hook searches companies without a template and writes the stock SMS flag and the default template id. |
| `_reset_sms_text_confirmation` | `20-27` | none | **Out of scope**: the uninstall hook searches companies with SMS text confirmation and clears the flag. |

### `confirm.stock.sms` wizard (`wizard/confirm_stock_sms.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `send_sms` | `13-19` | none | **Out of scope** (the ticket excludes wizards): flags the companies that have not received the warning yet and re-validates the pickings from `button_validate_picking_ids`. |
| `dont_send_sms` | `21-30` | none | **Out of scope**: the same, also clearing `stock_text_confirmation`. |

The SMS template data (`data/sms_data.xml:4-10`, the delivery body) and the
views are data and UI, not behavior.

## Verified versus unknown

**Verified** by `packages/addon-stock-sms/tests/` (18 tests in one file): the
warning selection (outgoing, phone, SMS confirmation, test mode, previous
warning), the hook gate (True super result, `skip_sms`, no picking), the
copied picking ids, the confirmation selection and its skip conditions, the
template/partner/queue values and input order. Expected values are transcribed
from the Odoo source. No differential run against a live Odoo is included.

**Unknown**:

- The behavior of the SMS send itself (`_message_sms_with_template`,
  `_notify_thread_by_sms`): rendering, recipient resolution, number
  formatting, notification and queue. It belongs to `addon-sms` and the
  wizard.
- The wizard action dict (view id, context copy) and the wizard's own writes.
- `_get_text_validation`'s company-dependent storage and the
  `stock_confirmation_type` selection: the port takes the resolved boolean.
- The post-init and uninstall hooks, access rights, views, data and
  translations, including the translated action name `SMS`.
- Whether `modules.module.current_test` differs from a plain boolean at
  runtime; the port takes it as an argument.

## Intentional differences

- Odoo's `False` is `null`, and recordsets are plain readonly values keyed by
  `bigint` ids.
- Planning functions return the decision (which pickings, which template and
  partner, whether to queue) instead of creating SMS or writing flags.
- `selectWarnSmsPickings` returns ids rather than a recordset; the union's
  order is the input order.
- The repeated `_get_text_validation('sms')` check is evaluated once, as one
  input boolean.

## Evidence

- `odoo-old/addons/stock_sms/models/stock_picking.py`,
  `res_company.py`, `res_config_settings.py`
- `odoo-old/addons/stock_sms/__init__.py`, `__manifest__.py`,
  `wizard/confirm_stock_sms.py`, `data/sms_data.xml`
- `odoo-old/addons/stock/models/res_company.py` (`_get_text_validation`)
- `odoo-old/addons/sms/models/mail_thread.py` (`_message_sms_with_template`,
  `_notify_thread_by_sms`)
- The tests under `packages/addon-stock-sms/tests/`
