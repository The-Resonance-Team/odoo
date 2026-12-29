# Mail Bot HR

## Scope

Odoo 20 `mail_bot_hr` (OdooBot - HR) is a bridge addon between `mail_bot`
and `hr`. Its tree is `__init__.py` (the license header only),
`__manifest__.py` (`depends: ['mail_bot', 'hr']`, `auto_install: True`),
`i18n/` and `views/res_users_views.xml`. The view file only relocates the
`notification_alert` widget between the hr user-preference forms: it removes
the widget from `hr.res_users_view_form_simple_modif` and re-adds it to
`hr.res_users_view_form_preferences`. There is no Python model, method,
field, compute or constraint, and no JavaScript of its own (the
`notification_alert` widget lives in the `web` addon).

This slice still creates `packages/addon-mail-bot-hr` with one root entry
point, `packages/addon-mail-bot-hr/index.ts`, which exports nothing, and a
test that imports it and pins the empty surface. The tier order is declared in
`.dependency-cruiser.cjs`: `addon-mail-bot-hr` sits in tier 3, above
`addon-hr` (tier 2) and `addon-mail` (tier 2), matching the
`mail_bot_hr` manifest dependencies (`mail_bot`, `hr`). There is no
import, so no workspace dependency is declared. The `notification_alert`
widget and the view assembly stay with the caller (web/hr frontends).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/mail_bot_hr/`).

## Method mapping

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `__init__.py` | `1-2` | none | **Out of scope**: no code, the license header only. |
| manifest | `__manifest__.py:1-18` | none | **Out of scope**: `depends ['mail_bot', 'hr']`, `auto_install True`, no data beyond the view file. The tier order represents it. |
| remove `notification_alert` widget from `hr.res_users_view_form_simple_modif` | `views/res_users_views.xml:3-11` | none | **Out of scope**: view assembly; the `notification_alert` widget (browser notification permission check) lives in the `web` addon and is not ported here. |
| re-add `notification_alert` widget to `hr.res_users_view_form_preferences` | `views/res_users_views.xml:12-22` | none | **Out of scope**, as above: view assembly, handled by the frontend/view layer. |
| translations | `i18n/` | none | **Out of scope**: i18n. |

The addon was added with exactly this content and never had a `models/`,
`static/` or `security/` directory at any commit reachable in the pinned
checkout.

## Verified versus unknown

**Verified** by `packages/addon-mail-bot-hr/tests/` (1 test in one file): the
entry point exports nothing.

**Unknown**:

- Whether the rewrite exposes an equivalent of the `notification_alert`
  widget and the hr preference-form view inheritance; that is owned by the
  web/hr frontend layers, not by this pure package.

## Intentional differences

- An empty entry point instead of an absent package: the package exists so
  the addon tier order and the ledger can name it, and the test keeps the
  surface empty.

## Evidence

- `odoo-old/addons/mail_bot_hr/__init__.py`, `__manifest__.py`,
  `views/res_users_views.xml`
- `packages/addon-mail-bot-hr/tests/surface.test.ts`
