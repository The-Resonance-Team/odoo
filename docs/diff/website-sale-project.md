# website_sale_project

Odoo 20 `website_sale_project` (Website Sale - Project) is a bridge addon that
adds `project_id` and `task_id` to `withdrawal.request`, creates a
`project.task` when a withdrawal request names a project, logs the customer
confirmation mail on that task, and exposes `project_id` in the website form
signature and form builder. The pure, database-free decisions live in
`packages/addon-website-sale-project` with one root entry point
`packages/addon-website-sale-project/index.ts`; `lib/` is private and tests
import only the root entry point.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_sale_project/` unless stated otherwise).
Line numbers are that checkout's. `addon-website-sale-project` sits in tier 1
of `.dependency-cruiser.cjs`: the port takes plain values and imports no other
package, so it matches the lowest tier. The Odoo manifest depends on
`website_sale` and `project`, neither of which is an import here.

**Ported, verified** means a pure decision is in `addon-website-sale-project`
and asserted by a unit test under `packages/addon-website-sale-project/tests/`;
it does not mean ORM wiring, mail delivery or chatter posts are ported. The
pinned checkout has no `addons/website_sale_project/tests` directory, so the
test expectations are derived from the source and the cited Odoo base helpers,
not from Odoo's own tests.

## Method mapping

| Odoo 20 method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `WithdrawalRequest._blacklisted_fields` | `models/withdrawal_request.py:18-19` | `withdrawalProjectBlacklistedFields`, `WITHDRAWAL_PROJECT_BLACKLISTED_FIELDS` | **Ported, verified**: appends `project_id` and `task_id` to `super()`'s list without deduplication. Evidence: `tests/withdrawal-project.test.ts`, 2 tests. |
| `WithdrawalRequest._notify_withdrawal_request` | `models/withdrawal_request.py:21-34` | `planWithdrawalTaskCreation` | **Ported, verified** for the task creation decision: only when `project_id` is set and its id != 0, with name `Withdrawal Request <order_reference>` (English source string), `project_id` and `description = nl2br_enclose(log_message, "p")` (HTML-escaped, `\n` → `<br>\n`, wrapped in `<p>`). Evidence: `tests/withdrawal-project.test.ts`, 5 tests. `project.task.create()`, `sudo()` and the `super()` notification are Gaps. |
| `WithdrawalRequest._log_mail_sent_to_customer` | `models/withdrawal_request.py:36-45` | `planWithdrawalTaskComment` | **Ported, verified** for the task comment decision: when `task_id` is set, post `mail_content["subject"]` and `mail_content["body"]` with `message_type="comment"` and `subtype_xmlid="mail.mt_comment"`. Evidence: `tests/withdrawal-project.test.ts`, 3 tests. `message_post` and the `super()` order chatter post are Gaps. |
| `Website._get_website_form_signature_fields` | `models/withdrawal_request.py:51-56` | `withdrawalRequestSignatureFields` | **Ported, verified**: appends `'project_id'` to `super()`'s signed fields for `'withdrawal.request'` only, leaving other models unchanged. For that model `super()` is `website_sale`, which adds `'recipient_emails'` (`addons/website_sale/models/withdrawal_request.py:153-157`). Evidence: `tests/withdrawal-project.test.ts`, 1 test (3 cases). |
| Form editor registry extension (JS) | `static/src/website_builder/website_sale_project_form_editor.js:5-22` | `addProjectFieldToRequestWithdrawalForm`, `REQUEST_WITHDRAWAL_PROJECT_FIELD` | **Ported, verified**: the `project_id` descriptor (`many2one`, `project.project`, `Project`, domain `[["is_template", "=", false]]`, `createAction: "project.open_view_project_all"`) is appended to `request_withdrawal.fields` while preserving the other action info. Evidence: `tests/withdrawal-project.test.ts`, 2 tests. Registry access and `{ force: true }` are Gaps. |
| `ir.model.fields.formbuilder_whitelist` data call | `data/website_sale_project_data.xml:3-6` | `WEBSITE_SALE_PROJECT_FORMBUILDER_WHITELIST` | **Ported, verified** for the pure declaration: model `withdrawal.request`, fields `['project_id']`. Evidence: `tests/withdrawal-project.test.ts`, 1 test. Executing `formbuilder_whitelist` is a Gap. |
| `WithdrawalRequest.project_id` field | `models/withdrawal_request.py:11-15` | none | **Out of scope**: schema (Many2one `project.project`, domain `[("is_template", "=", False)]`). The JS descriptor carries the same domain. |
| `WithdrawalRequest.task_id` field | `models/withdrawal_request.py:16` | none | **Out of scope**: schema (Many2one `project.task`). |
| Manifest | `__manifest__.py:3-22` | none | **Out of scope**: `depends: ['website_sale', 'project']`, `auto_install: True`, `website.website_builder_assets` bundle. |

## Gaps

- **No Odoo test suite**: the pinned checkout has no `addons/website_sale_project/tests` directory (and `website_sale/tests` has no withdrawal-request tests). No differential run against a live Odoo was performed.
- **ORM and storage**: `project_id`/`task_id` column declarations, `project.task.sudo().create()`, `task_id.message_post()`, the `super()` calls (the `recipient_emails` notification email and order chatter post in `website_sale`), and the `ir.model.fields.formbuilder_whitelist` execution are unported.
- **Website form signature**: `Website._get_website_form_signature` in `addons/website/models/website_form.py:17-23` (sorting, truthiness filter, HMAC) stays with the caller; only this addon's field-name extension is ported.
- **Website builder JS runtime**: `registry.category("builder.form_editor_actions")` lookup/add with `{ force: true }`, the `@website_sale/website_builder/website_sale_form_editor` import, and the `website.website_builder_assets` bundle are unported.
- **Translations, views and manifest behavior**: `i18n/`, `_t("Project")` and `self.env._("Withdrawal Request %(order_reference)s", ...)` are returned as English source strings; `auto_install` is unported.

## Unknown

- The exact rendering of an unset (`False`) `log_message` through Odoo's `escape_silent` is not asserted: the port takes a resolved `string`.
- Non-English translations of the task name and the `Project` label are unknown.
- `planWithdrawalTaskComment` follows `if self.task_id:` (recordset truthiness), so a plain id `0` still plans a comment; unlike `_notify_withdrawal_request`, there is no explicit `.id != 0` guard. Whether id 0 can occur for `task_id` in practice is unknown.

## Intentional differences

- Odoo's `False` is `null`/`undefined`; recordsets are plain ids (`bigint | number`).
- Planning functions return plain values instead of creating tasks or posting messages; the caller performs the writes.
- Returned arrays/tuples are `string[]` rather than Python tuples.

## Evidence

- `odoo-old/addons/website_sale_project/models/withdrawal_request.py`
- `odoo-old/addons/website_sale_project/static/src/website_builder/website_sale_project_form_editor.js`
- `odoo-old/addons/website_sale_project/data/website_sale_project_data.xml`
- `odoo-old/addons/website_sale_project/__manifest__.py`
- `odoo-old/addons/website_sale/models/withdrawal_request.py` and `addons/website/models/website_form.py`
- `odoo-old/odoo/addons/base/models/ir_qweb_fields.py` (`nl2br_enclose`)
- `packages/addon-website-sale-project/tests/withdrawal-project.test.ts` (14 tests)

