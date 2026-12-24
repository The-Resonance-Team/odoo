# Base install request

## Scope

Odoo 20 `base_install_request` lets a user outside the Settings group ask a
Settings user to install an app, and lets that user review the app and its
dependencies before installing it. Its Python is `models/ir_module_module.py`
(20 lines), `wizard/base_module_install_request.py` (112) and the post-init
hook in `__init__.py` (10-21); the rest is views, mail templates, security,
data and translations.

The rewrite lives in `packages/addon-base-install-request`: one root entry
point, `index.ts`, with `lib/` private implementation split by concern
(`module-action`, `request`, `request-mail`, `review`, `auto-install`,
`fields`, `html`, `errors`). Tests import only the root file.

The addon has no `tests/` directory at the pinned commit, so there are no Odoo
test expectations to port.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/base_install_request/` unless stated otherwise). Line
numbers are that checkout's.

"Ported, verified" means the pure body is in `addon-base-install-request` and
a unit test asserts it; it does not mean the ORM records, QWeb rendering, mail
sending or window actions are ported.

## Method mapping

### `ir.module.module` (`models/ir_module_module.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `action_open_install_request` | `10-19` | `buildInstallRequestAction` | **Ported, verified**: `act_window`, target `new`, name `Activation Request for <shortdesc>`, form view of `base.module.install.request`, context `default_module_id`. Evidence: `tests/module-action.test.ts`. The `ensure_one` guard and the action dispatch are the caller's. |
| Kanban "Request Access" button | `views/ir_module_module_views.xml:9` | `isInstallRequestVisible` | **Ported, verified**: shown only when `state == 'uninstalled'`, `to_buy` is false and the user is outside `base.group_system`. Evidence: `tests/module-action.test.ts`. The view record itself is out of scope. |
| Apps menu group restriction | `views/ir_module_module_views.xml:14-16` | none | **Out of scope**: menu record and group storage. |

### `base.module.install.request` (`wizard/base_module_install_request.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_name`, `_description`, `_rec_name` | `10-12` | none | **Out of scope**: model registration. The model is `base.module.install.request`, named by `module_id`. |
| `module_id`, `user_id`, `user_ids`, `body_html`, `qweb_template_xmlid` fields | `14-22` | `INSTALL_REQUEST_FIELDS`, `UNINSTALLED_MODULE_DOMAIN` | **Ported, verified** for the metadata (names, comodel, required, domain, ondelete, readonly, compute); storage is out of scope. Evidence: `tests/request.test.ts`. |
| `user_id` default | `:19` | `installRequestDefaults` | **Ported, verified**: the acting user. Evidence: `tests/request.test.ts`. |
| `qweb_template_xmlid` default | `:22` | `installRequestDefaults`, `REQUEST_TEMPLATE_XMLID` | **Ported, verified**: `base_install_request.mail_installation_request_template`. Evidence: `tests/request.test.ts`. |
| `_compute_user_ids` | `24-27` | `computeRequestRecipientIds` | **Ported, verified**: the `(6, 0, ids)` command over the Settings group's users. Resolving `all_user_ids` through implied groups (`res_groups.py:334-336`, `:24-25`) is the caller's. Evidence: `tests/request.test.ts`. |
| `action_send_request` template values | `32-41` | `buildRequestTemplateContext` | **Ported, verified**: `body_html`, `menu_id`, `module_id`, `partner`, `request` and `show_body`. QWeb rendering is the caller's. Evidence: `tests/request.test.ts`. |
| `is_html_empty` | `odoo/tools/mail.py:532-547`, used at `:39` | `isHtmlEmpty` | **Ported, verified** for the formatting-tag and icon cases; the full HTML5 named-entity table is a Gap. Evidence: `tests/request.test.ts`. |
| `_render_encapsulate` `add_context` | `42-47` | `buildRequestNotificationContext` | **Ported, verified**: `model_description`. The `mail.mail_notification_light` render is the caller's. Evidence: `tests/request-mail.test.ts`. |
| `email_formatted` fallback | `:52` | `requestEmailFrom` | **Ported, verified**: wizard user, then current user, then null (Odoo `False`). Evidence: `tests/request-mail.test.ts`. |
| `mail.mail` values | `49-55` | `buildRequestMailValues` | **Ported, verified**: `auto_delete`, body, from, the `(4, partner)` recipient and the subject. Evidence: `tests/request-mail.test.ts`. |
| `mail.mail` create and send | `57-58` | none | **Out of scope**: storage and side effects. |
| Returned notification | `60-68` | `buildRequestSentNotification` | **Ported, verified**: the success `display_notification` closing the window. Evidence: `tests/request-mail.test.ts`. |

### `base.module.install.review` (`wizard/base_module_install_request.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_name`, `_description`, `_rec_name` | `72-74` | none | **Out of scope**: model registration. |
| `module_id`, `module_ids`, `modules_description` fields | `76-83` | `INSTALL_REVIEW_FIELDS` | **Ported, verified** for the metadata; storage is out of scope. Evidence: `tests/review.test.ts`. |
| `_compute_modules_description` | `85-91` | `planReviewDescription` | **Ported, verified**: the `module_ids` set command, the app list and the template's `any(app.application)` section decision (`data/mail_templates_module_install.xml:4`). The QWeb render is the caller's. Evidence: `tests/review.test.ts`. |
| `_get_depending_apps` | `93-103` | `collectDependingApps` | **Ported, verified**: both `UserError`s, the module itself, application dependencies and each dependency's upstream closure, deduplicated in recordset-union order (first occurrence). `upstream_dependencies` is the caller callback `UpstreamDependencies`. Evidence: `tests/review.test.ts`. |
| `action_install_module` | `105-111` | `buildInstallModuleAction` | **Ported, verified** for the returned `home` client action; `button_immediate_install` is out of scope. Evidence: `tests/review.test.ts`. |
| Review `act_window` | `wizard/base_module_install_request_views.xml:37-43` | none | **Out of scope**: view/action record. |

### Post-init hook (`__init__.py`)

| Odoo 20 function | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_auto_install_apps` | `10-21` | `selectAutoInstallModules`, `autoInstallDomain`, `PRODUCTIVITY_APP_NAMES`, `PRODUCTIVITY_APPS_CONFIG` | **Ported, verified**: the `default_productivity_apps` gate, the eight module names and the uninstalled filter/domain. The search, `sudo` and `button_install` are out of scope. Evidence: `tests/auto-install.test.ts`. |

### Dependencies from `ir.module.module`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `upstream_dependencies` | `odoo/addons/base/models/ir_module.py:556-590` | none (callback contract) | **Out of scope**: the recursive SQL closure excluding installed, uninstallable and to-remove modules; the caller passes the resulting records to `collectDependingApps`. |

## Gaps

- No Odoo tests exist for this addon at the pinned commit, so no upstream
  expectations were ported; every test derives from the source.
- QWeb rendering is not ported: the request template, the review description
  and the `mail.mail_notification_light` layout stay with the caller. The port
  returns plain contexts and plans (`buildRequestTemplateContext`,
  `buildRequestNotificationContext`, `planReviewDescription`).
- `mail.mail` creation and sending, `button_install`,
  `button_immediate_install`, window action dispatch and all ORM field storage
  are out of scope.
- `isHtmlEmpty` ports numeric character references and a small set of common
  named entities, not Python's full HTML5 `html.unescape` table.
  `upstream_dependencies`'s SQL closure is not reimplemented; it is a callback
  contract.
- `ir.qweb._render` injects `user_id` (the environment user,
  `ir_qweb.py:1377`) into the request template; it is not part of the context
  the port returns.
- The addon's views, mail templates, security CSV, data and translations are
  not ported.

## Unknown

- No differential run against Odoo. Expected values come from the source.
- The request template also reads `user_id.company_id.email_secondary_color`
  and `email_primary_color`; the port does not model them (they are QWeb
  environment values).
- Recordset union order is reproduced as first-occurrence insertion order;
  a dependency cycle is deduplicated the same way, but no Odoo case exercises
  one.

## Intentional differences

- Recordsets and ORM fields are plain input objects; Odoo `False` is `null`;
  ids are numbers.
- Window actions and notifications are plain objects with camelCase action
  keys (`viewMode`, `resModel`); Odoo domain tuples and x2many commands are
  arrays.
- The wizard messages are returned in English, the source of Odoo's
  translated strings.