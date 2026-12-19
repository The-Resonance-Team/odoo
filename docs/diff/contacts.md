# Contacts

## Scope

Odoo 20 `contacts` (Contacts) is mostly declarative: a hierarchy view, an
action, menus, demo data, translations and assets around two thin
`res.partner`/`res.users` overrides. This slice adds
`packages/addon-contacts` with one root entry point,
`packages/addon-contacts/index.ts`, and private `lib/` modules for the pure
parts: the contacts root-menu append, the `res.partner` systray activity icon
override, and the two computational expressions of the hierarchy card
template (color class number and type marker icon).

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-contacts` sits in tier 3, above `addon-mail` (tier 2) and
`addon-base-address-extended` (tier 1), matching the manifest dependencies
`base_address_extended`, `mail`, `web_hierarchy` (`__manifest__.py:13`).
`web_hierarchy` is not ported. The package imports nothing, so it declares no
workspace dependency.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`. Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-contacts` and unit-tested; it
does not mean the ORM wiring, records, menus, views or assets around it are
ported.

## Method mapping

### `res.partner` (`models/res_partner.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_backend_root_menu_ids` | `9-10` | `backendRootMenuIds` | **Ported**: the `super()` ids followed by `env.ref('contacts.menu_contacts').id`. The resolved menu id is injected by the caller, as Odoo resolves it from the database. The mail `ir.ui.menu` consumer (`mail/models/ir_ui_menu.py:40`) is not ported. |

### `res.users` (`models/res_users.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_activity_groups` | `9-18` | `applyContactsActivityIcon`, `CONTACTS_APP_ICON` | **Ported** for the decision: for each group whose `model` is `res.partner`, replace `icon` with the contacts application icon; other groups are untouched. The `super()` activity search, grouping and access filtering (`mail/models/res_users.py:515-583`) stays in mail and the caller. |

The icon value is `Manifest.for_addon('contacts').icon`
(`odoo/modules/module.py:225-226`), which falls back to
`contacts/static/description/icon.png` because the manifest declares no icon
(`module.py:431-443`).

### Views (`views/contact_views.xml`)

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Hierarchy card color class number `commercial_partner_id.raw_value ? ((raw_value - 1) % 11) + 1 : 0` | `13` | `hierarchyNodeColor` | **Ported**. The many2one `raw_value` is the id or `false` (`web/static/src/views/card/card_renderer.js:24-43`). |
| Hierarchy card type marker icon `{'invoice': 'description', 'delivery': 'local_shipping', 'other': 'deployed_code'}[type.raw_value]` | `23` | `hierarchyTypeIcon`, `HIERARCHY_TYPE_ICONS` | **Ported**. The marker's `t-if="record.type.raw_value != 'contact'"` and the rest of the card rendering are view behavior, not ported. |
| Hierarchy view record (`<hierarchy child_field avatar_field label>` and its fields) | `3-50` | none | **Out of scope**: `ir.ui.view` data and QWeb rendering. The rewrite's web client owns views. |
| `action_contacts` (`name`, `explanation`, `path`, `res_model`, `view_mode`, `search_view_id`, `context`, `help`) | `52-67` | none | **Out of scope**: `ir.actions.act_window` data consumed by the web client. The `context` is the literal `{'default_is_company': True}` (`59`), not a builder, and `view_mode` is a literal list (`57`). |
| `action_contacts_view_kanban` / `_tree` / `_form` bindings | `68-85` | none | **Out of scope**: `ir.actions.act_window.view` data. |
| Menus: root `menu_contacts`, `res_partner_menu_contacts`, `res_partner_menu_config` and the localization children | `88-148` | none | **Out of scope**: menu data and group-based visibility (`base.group_user_regular`, `base.group_partner_manager`, `base.group_system`, `base.group_no_one`); the rewrite's menu/authorization layer owns it. `_get_backend_root_menu_ids` is the only code link to `menu_contacts`. |

### Data, assets and translations

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Demo mail message and scheduled notification | `data/mail_demo.xml` | none | **Out of scope**: demo data, and mail scheduling is not ported. |
| Contacts app icons | `static/description/` | none | **Out of scope**: assets. |
| Hierarchy card stylesheet | `static/src/views/contacts_hierarchy/contacts_hierarchy_card.scss` | none | **Out of scope**: styling. |
| `debug_menu_set_defaults` tour | `static/tests/tours/debug_menu_set_defaults.js` | none | **Out of scope**: browser tour; the Odoo test that would run it is commented out (`tests/test_ui.py:25-26`). |
| Translations | `i18n/` | none | **Out of scope**: i18n. |

### Tests (`tests/test_ui.py`)

| Odoo 20 test | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `TestUi.test_set_defaults` | `9-26` | none | **Out of scope**: asserts the `function` field is editable and that `ir.default` has no entry, then checks `new().function` is `False`. It needs the ORM and the debug-menu default machinery; the browser tour itself is commented out. |
| `TestUi.test_vat_label_string` | `28-37` | none | **Out of scope**: sets the company country's `vat_label` and asserts `get_views` renders the `vat` field string as `TVA`. View rendering. |

## Verified versus unknown

**Verified** by `packages/addon-contacts/tests/` (17 tests across three
files): the root menu append order, duplicates and input immutability; the
activity icon replacement for every `res.partner` group, the untouched other
groups and fields, the preserved order and the unmutated input; the hierarchy
color for unset values, ids 1/2/11 and the 12/22/23 wrap; and the type icon
mapping, including `contact` and unknown types. Expected values are
transcribed from the Odoo source and template; no differential run against a
live Odoo is included.

**Unknown**:

- The exact runtime shape of the hierarchy card record values beyond
  `raw_value` (string ids, records loaded lazily) and the QWeb evaluation of
  the template expressions.
- The full activity group dict shape; only `model` and `icon` are modeled.
- How `mail.activity` groups for inaccessible partner records are built; the
  contacts override only sees the resulting groups.
- The effective menu ordering and group visibility in Odoo, and how the
  rewrite's menu layer will consume `backendRootMenuIds`.

## Intentional differences

- Odoo mutates the activity group dicts in place; `applyContactsActivityIcon`
  returns a new list and copies only the matching groups.
- Odoo `False` is `null`/`undefined`; record ids are `bigint` in the menu
  helper and `number` in the hierarchy color, following the web client's
  numeric ids.

## Evidence

- `odoo-old/addons/contacts/models/res_partner.py`, `models/res_users.py`,
  `views/contact_views.xml`, `tests/test_ui.py`, `__manifest__.py`
- `odoo-old/odoo/modules/module.py` (`Manifest.icon`, `get_module_icon`)
- `odoo-old/addons/mail/models/res_users.py` (`_get_activity_groups`)
- `odoo-old/addons/web/static/src/views/card/card_renderer.js`
  (`getRawValue`)
- `packages/addon-contacts/tests/`