# POS SMS

## Scope

Odoo 20 `pos_sms` (POS - SMS) links the Point of Sale to SMS so an order
receipt can be sent by text (`depends: ['point_of_sale', 'sms']`). It adds an
SMS receipt template on `pos.config`, a related setting on
`res.config.settings`, a send action on `pos.order`, two data records (the
SMS template and the main POS config wiring) and an uninstall hook.

The rewrite adds `packages/addon-pos-sms`: one root entry point,
`packages/addon-pos-sms/index.ts`, with `lib/` private. Tests import only that
root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-pos-sms` sits in tier 5, above `addon-sms` (tier 4) and respecting the
`point_of_sale` dependency (not listed in the tier array). The package has no
workspace runtime dependency.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/pos_sms/`). Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-pos-sms` and unit-tested; it
does not mean the ORM wiring, POS frontend, views, data loading, i18n or DML
around it are ported.

## Method mapping

### `pos.config` (`models/pos_config.py`)

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `sms_receipt_template_id` (Many2one `sms.template`, domain `[('model', '=', 'pos.order')]`) | `pos_config.py:8` | `POS_ORDER_MODEL`, `PosConfigSmsSettings.smsReceiptTemplateId` | **Ported as data shape**: the target model/domain is represented by `POS_ORDER_MODEL` and the typed config field; the Many2one, domain enforcement and storage are ORM concerns. `tests/pos-sms.test.ts`. |

### `pos.order` (`models/pos_order.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_sms_receipt_template` | `pos_order.py:7-10` | `getSmsReceiptTemplateId` | **Ported**: returns the config template id when `module_pos_sms` is enabled, else `null` (Odoo `False`); an unset template stays unset. `tests/pos-sms.test.ts`. |
| `action_sent_message_on_sms` | `pos_order.py:12-28` | `planSendPosSmsReceipt` | **Ported** for the decision/plan: `template or self._get_sms_receipt_template()` resolves the template (an explicit override wins, even with the module flag off), no-op when template or phone is missing, otherwise the `sms.composer` create values (`composition_mode='comment'`, `numbers`/`recipient_single_number_itf` = phone, `template_id`, `res_model='pos.order'`), the `active_id` context and the `mobile = phone` write that Odoo performs before `action_send_sms()`. **Gaps**: `ensure_one()`, the composer create/send and the actual write are the caller's. `tests/pos-sms.test.ts`. |

### `res.config.settings` (`models/res_config_settings.py`)

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `pos_sms_receipt_template_id` (related to `pos_config_id.sms_receipt_template_id`, `readonly=False`) | `res_config_settings.py:7` | none | **Out of scope**: settings field plumbing / view binding. The underlying config decision is ported on `pos.config`. |

### Hook and data

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `uninstall_hook` | `__init__.py:5-6` | `planDisablePosSmsOnUninstall` | **Ported** for the decision: configs with `module_pos_sms` enabled are selected for clearing (input order preserved). The search and write are the caller's. `tests/pos-sms.test.ts`. |
| `sms.template` "POS: Sent Order Confirmation via Text" | `data/sms_data.xml` | `POS_SMS_RECEIPT_TEMPLATE`, `POS_SMS_RECEIPT_TEMPLATE_XMLID`, `POS_ORDER_MODEL` | **Ported as constants**: name, model and body text. The template record, rendering and translations are out of scope. `tests/pos-sms.test.ts`. |
| main POS config wiring to the SMS template | `data/point_of_sale_data.xml` | `POS_MAIN_CONFIG_XMLID` | **Ported as constant**: the wired config xmlid is exported; the data-load write is out of scope. `tests/pos-sms.test.ts`. |

### Frontend, assets and tests

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_assets_pos` / receipt popup SMS send | `static/src/app/components/popups/send_receipt_popup/send_receipt_popup.js`, `__manifest__.py` | none | **Out of scope**: POS OWL frontend. |
| Tours and frontend test | `static/tests/tours/*`, `tests/test_frontend.py` | none | **Out of scope**: JS tour / HttpCase UI test. The tour asserts phone autofill with `module_pos_sms` enabled; it does not exercise the Python send decision. |

## Verified versus unknown

**Verified** by `packages/addon-pos-sms/tests/` (1 file, 11 tests): template
selection gated by `module_pos_sms`, the send plan's template resolution
(including explicit override bypassing the module flag), the composer
context/values (`comment`, numbers, recipient, template id, `pos.order`,
`active_id`), the `mobile` write value, no-op on missing phone/template,
uninstall selection, and the shipped template data constants. Expected values
are transcribed from the Odoo source; no differential run against a live Odoo
is included.

**Unknown**:
- Runtime behavior of `sms.composer.action_send_sms()` and the created
  composer record (delegated to `addon-sms` / the SMS service; not re-ported
  here).
- The real `module_pos_sms` storage/flag semantics beyond the boolean check
  (the field is defined by `point_of_sale` in Odoo, line 205 of
  `pos_config.py`; this addon only reads it and clears it on uninstall).
- The POS frontend receipt-popup SMS flow (JS) and its tour; no Python send
  test exists in the addon.
- Settings view behavior and access control.
- QWeb rendering of the SMS body and i18n translations.

## Intentional differences

- Odoo's `False` / empty recordset is `null`.
- The send action is a pure plan (template id, composer context/values,
  `mobileToSet`) instead of creating a composer, writing `mobile` and sending;
  the caller performs those side effects and the `ensure_one()` guard.
- The uninstall hook is a selection plan over provided config records instead of
  a search+write on `env`.
- The SMS template body is exported as the meaningful text constant (the XML
  field's string content), not as an XML-parsed node.

## Evidence

- `odoo-old/addons/pos_sms/__manifest__.py`
- `odoo-old/addons/pos_sms/__init__.py`
- `odoo-old/addons/pos_sms/models/pos_config.py`
- `odoo-old/addons/pos_sms/models/pos_order.py`
- `odoo-old/addons/pos_sms/models/res_config_settings.py`
- `odoo-old/addons/pos_sms/data/sms_data.xml`
- `odoo-old/addons/pos_sms/data/point_of_sale_data.xml`
- `odoo-old/addons/pos_sms/views/res_config_settings_views.xml`
- `odoo-old/addons/pos_sms/tests/test_frontend.py`
- `odoo-old/addons/point_of_sale/models/pos_config.py:205` (`module_pos_sms` field)
- `packages/addon-pos-sms/tests/pos-sms.test.ts`
