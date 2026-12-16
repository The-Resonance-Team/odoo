# Project SMS

## Scope

Odoo 20 `project_sms` (Project - SMS) sends an SMS when a project or a task
reaches a stage that has an SMS template. This slice adds the pure behavior in
`packages/addon-project-sms`: one root entry point,
`packages/addon-project-sms/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-project-sms` sits in tier 5, above
`addon-project` (tier 4) and `addon-sms` (tier 4), matching the
`project_sms` manifest dependencies (`project`, `sms`). The package declares
no workspace dependency: the port takes plain values, so the tier order, not
an import, represents the Odoo dependency.

Out of scope: views, security, i18n, the 1.1 migration script, and ORM/DML.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/project_sms/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure decision is in `addon-project-sms` and unit-tested;
it does not mean the ORM wiring or the SMS send is ported.

## Method mapping

### `project.project` (`models/project_project.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_send_sms` | `10-16` | `planProjectStageSms` | **Ported** for the decision: a project with a partner, a stage and a stage template sends the template to `partner_id.ids` (:12-16). Odoo loops over `self.sudo()` and sends through `with_env(self.env)`; that is access and environment, not decision. Gap: `_message_sms_with_template` (rendering, recipients, send) is `addon-sms`'s gap (`docs/diff/sms-mail.md`). Odoo case: `tests/test_project_sharing.py::test_portal_user_can_change_stage_with_sms_template` (:58-63) writes a project stage with a template and asserts one SMS to the project partner phone. Evidence: `tests/stage-sms.test.ts`, 3 tests. |
| `create` | `18-22` | `planProjectStageSms` | **Ported** for the decision: every created project runs `_send_sms`. The create itself is the caller's. |
| `write` | `24-27` | `shouldSendSmsOnStageWrite` + `planProjectStageSms` | **Ported** for the trigger: `_send_sms` runs on the written records only when `'stage_id' in vals` (:26), whatever the value. The write is the caller's. Evidence: `tests/stage-sms.test.ts`, 4 tests. |

### `project.task` (`models/project_task.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_send_sms` | `10-16` | `planTaskStageSms` | **Ported** for the decision: as for projects, and a template task is skipped (:12 `not task.is_template`). Odoo case: `tests/test_project_sharing.py::test_portal_user_can_change_stage_with_sms_template` (:35-56) writes a task stage with a template and asserts the SMS to the task partner phone, then none when the author is the recipient. Evidence: `tests/stage-sms.test.ts`, 3 tests. |
| `create` | `18-22` | `planTaskStageSms` | **Ported** for the decision: every created task runs `_send_sms`. |
| `write` | `24-29` | `shouldSendSmsOnStageWrite` + `planTaskStageSms` | **Ported** for the trigger (`'stage_id' in vals`, :27) and the sudo call (:29, access, not decision). Evidence: `tests/stage-sms.test.ts`, 4 tests. |

### Template fields

| Odoo 20 field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `project.project.stage.sms_template_id` | `models/project_stage.py:10-12` | none | **Out of scope**: schema. The domain `[('model', '=', 'project.project')]` is declarative; the plans read the template id as an input. |
| `project.task.type.sms_template_id` | `models/project_task_type.py:10-12` | none | **Out of scope**: schema, with the domain `[('model', '=', 'project.task')]`. |

### Migration (`upgrades/1.1/pre-migrate.py`)

| Odoo 20 function | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `migrate` | `3-13` | none | **Out of scope**: a SQL update of an `ir.rule` domain, data migration. |

## Verified versus unknown

**Verified** by `packages/addon-project-sms/tests/` (10 tests in one file):
the project and task selections with their guards, the template-task skip,
input order, the `stage_id` write trigger (including the same stage and a
falsy value) and the other-field case. Expected values are transcribed from
the Odoo source and the cited Odoo test. No differential run against a live
Odoo is included.

**Unknown**:

- The SMS send (`_message_sms_with_template`) and its notification: it is
  `addon-sms`'s gap. The recipient is `partner_id`; the number formatting,
  author-is-recipient exclusion and gateway delivery are outside this port.
- The `with_env`/sudo access behavior around the send.
- The stage template fields' storage, domains and views.
- Access rights, the `ir.rule` on SMS templates for project managers, views,
  translations and the migration script.
- Whether a write that sets the same stage still sends in every deployment:
  the port follows the source (`'stage_id' in vals`), the Odoo test only
  changes to a different stage.

## Intentional differences

- Odoo's `False` is `null`, and recordsets are plain readonly values keyed by
  `bigint` ids.
- Planning functions return the send plan instead of posting the SMS.
- One shared selector backs the project and task plans; the task variant adds
  the template filter, and the two exported functions keep the source's
  method names.

## Evidence

- `odoo-old/addons/project_sms/models/project_project.py`,
  `project_task.py`, `project_stage.py`, `project_task_type.py`
- `odoo-old/addons/project_sms/tests/test_project_sharing.py`
- `odoo-old/addons/sms/models/mail_thread.py` (`_message_sms_with_template`)
- The tests under `packages/addon-project-sms/tests/`
