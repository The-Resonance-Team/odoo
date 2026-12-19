# CRM SMS

## Scope

Odoo 20 `crm_sms` (SMS in CRM) has no Python model code at the pin:
`__init__.py` is the license header only. Its tree is `__manifest__.py`,
`views/crm_lead_views.xml`, `security/ir.access.csv`,
`tests/test_crm_lead.py` and `i18n/`. It adds two SMS composer actions to
`crm.lead`, a record rule for sale managers on `sms.template`, and a test
that `crm.lead.phone_sanitized` follows `phone`. The model overrides it once
had were moved out of the addon before the pin: `crm_sms/models/crm_lead.py`
(`_sms_get_number_fields`) was deleted in `5d4208d44d90` and the leftover
empty `models/` package in `46d015abd817`, so the SMS/phone field logic now
lives in `sms` and `phone_validation` and the CRM-side compute in `crm`.

This slice adds `packages/addon-crm-sms` with one root entry point,
`packages/addon-crm-sms/index.ts`, and private `lib/`. Tests import only that
root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-crm-sms` sits in tier 5, above `addon-crm` (tier 3) and `addon-sms`
(tier 4), matching the `crm_sms` manifest dependencies (`crm`, `sms`). The
package depends on `@odoo/addon-sms` for its public `Domain` type.

Out of scope: action records, views, ACL enforcement, i18n and ORM/DML.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; `addons/crm_sms/` unless stated otherwise.

"Ported" means the pure body is in `addon-crm-sms` and unit-tested; it does
not mean the action is opened, the composer is created or the record rule is
enforced.

## Method mapping

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `crm_lead_act_window_sms_composer_single` context | `views/crm_lead_views.xml:9-13` | `buildCrmLeadSmsComposerMassContext`, `planCrmLeadSmsComposerMassAction` | **Ported**: `default_composition_mode='mass'`, `default_mass_keep_log=True` and `default_res_ids=active_ids`. The ids are an input and are copied. Verified by `tests/lead-sms-composer.test.ts`: the context value, an empty selection, the copied list, the action kept with its context replaced and the base action not mutated. Odoo ships no test for this action. |
| `crm_lead_act_window_sms_composer_multi` context | `views/crm_lead_views.xml:22-25` | `buildCrmLeadSmsComposerCommentContext`, `planCrmLeadSmsComposerCommentAction` | **Ported**: `default_composition_mode='comment'` and `default_res_id=active_id`. Verified by the same file: the context value, the action kept with its context set and the base action not mutated. |
| Action record fields | `views/crm_lead_views.xml:4-8,14-15,17-21,26-27` | none | **Out of scope**: `ir.actions.act_window` data (name `Send SMS`, `res_model sms.composer`, `view_mode form`, `target new`, binding to `crm.model_crm_lead` for `list,kanban` and `form`). The port takes the action dict as an input and returns it with the context set. |
| View inheritance and buttons | `views/crm_lead_views.xml:30-51` | none | **Out of scope**: views. It adds the SMS buttons to the opportunity list/kanban header and the form header (`invisible="won_status == 'lost'"`) and removes the form button from the reporting tree. |
| Sale manager read access on `sms.template` | `security/ir.access.csv:2` | none | **Out of scope**: an ACL row handled by the rewrite's authorization layer (ADR 0016; `docs/diff/approved-targets.md`). |
| Sale manager CUD record rule on `sms.template` | `security/ir.access.csv:3` | `buildCrmSmsTemplateAccessDomain`, `isCrmSmsTemplateTargetModel` | **Ported** for the domain value: `[('model_id.model', 'in', ('crm.lead', 'res.partner'))]`, returned as `[['model_id.model', 'in', ['crm.lead', 'res.partner']]]`, and the matching predicate. The group, the operation and enforcing the rule stay in the authorization layer, as for `sale_sms` (`docs/diff/sale-sms.md`). Verified by `tests/sms-template-access.test.ts`: the model list, the domain, a fresh domain per call and the match for the two allowed models plus other, empty and unset models. |
| `test_phone_mobile_update` | `tests/test_crm_lead.py:12-27` | none here | **Out of scope for this addon, already ported elsewhere**: it creates a `crm.lead` with `phone`, checks `phone_sanitized`, clears `phone` and checks false, then writes another `phone` and checks both fields. The `phone_sanitized` compute is `computePhoneSanitized` in `addon-phone-validation` (`docs/diff/phone-validation.md`, `mail.thread.phone._compute_phone_sanitized` `:148-156`) and the lead phone update is `computePhone` in `addon-crm` (`docs/diff/crm-lead.md`). Expected values come from `crm/tests/common.py:187-196` (`test_phone_data`, `test_phone_data_sanitized`). |
| Manifest | `__manifest__.py:3-16` | none | **Out of scope**: `depends ['crm', 'sms']`, `auto_install True` and the data files. The tier order represents the dependencies. |
| Translations | `i18n/` | none | **Out of scope**: i18n. |

## Verified versus unknown

**Verified** by `packages/addon-crm-sms/tests/` (14 tests across 2 files):
the two composer contexts, the copied mass id list, both action planners
(kept fields, replaced context, no mutation), the template model list and
domain, a fresh domain per call, and the template model predicate.

**Unknown**:

- How the web client evaluates the stored context literal (active ids, JSON
  transport) and which defaults the composer finally applies. The composer's
  own `default_get` and field converts are `addon-sms` behavior.
- The effective access behavior of the two `ir.access` rows in Odoo,
  including record-rule evaluation for other groups. The rewrite's
  authorization layer owns it; no capability is defined for SMS templates
  yet.
- Whether any view consumer depends on the removed reporting-tree button.

## Intentional differences

- The context is a plain readonly value; Odoo stores a Python literal and
  evaluates it with the active ids.
- `default_res_ids` is a `readonly number[]`, the JSON-facing form Odoo
  stores in the composer's `res_ids` Char field (str() on write,
  `literal_eval` on read; see `docs/diff/sms-misc.md` on JSON-facing ids).
- The id list is copied instead of aliased.
- The action dict is readonly: Odoo mutates the action record's dict, the
  port returns a new one.
- `buildCrmSmsTemplateAccessDomain` returns a fresh domain per call.
- Context keys keep Odoo's names; the action's other keys pass through
  unchanged.

## Evidence

- `odoo-old/addons/crm_sms/__init__.py`, `__manifest__.py`,
  `views/crm_lead_views.xml`, `security/ir.access.csv`,
  `tests/test_crm_lead.py`, `i18n/crm_sms.pot`
- `odoo-old/addons/crm/tests/common.py:187-196` (phone test data)
- `odoo-old/addons/sms/wizard/sms_composer.py:20-43` (composer defaults),
  `odoo-old/addons/phone_validation/models/mail_thread_phone.py:148-156`
- `packages/addon-crm-sms/tests/lead-sms-composer.test.ts`,
  `packages/addon-crm-sms/tests/sms-template-access.test.ts`
