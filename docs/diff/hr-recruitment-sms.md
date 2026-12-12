# HR recruitment SMS

## Scope

Odoo 20 `hr_recruitment_sms` (Recruitment - SMS) extends `hr.applicant` with
one method, `action_send_sms`, which opens the SMS composer as a mass send to
the selected applicants. The whole addon is one 16-line Python file:
`addons/hr_recruitment_sms/models/hr_applicant.py`, plus views and i18n. This
slice adds the pure behavior in `packages/addon-hr-recruitment-sms`: one root
entry point, `packages/addon-hr-recruitment-sms/index.ts`, with `lib/`
private. Tests import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-hr-recruitment-sms` sits in tier 5, above
`addon-hr-recruitment` (tier 3) and `addon-sms` (tier 4), matching the
`hr_recruitment_sms` manifest dependencies (`hr_recruitment`, `sms`). The
package declares no workspace dependency: the port takes plain values (the
action dict and the ids), so the tier order, not an import, represents the
Odoo dependency.

Out of scope: views, data, i18n, and ORM/DML.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; `addons/hr_recruitment_sms/models/hr_applicant.py` unless
stated otherwise.

"Ported" means the pure body is in `addon-hr-recruitment-sms` and
unit-tested; it does not mean the ORM wiring, the action lookup or the send is
ported.

## Method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `action_send_sms` | `9-16` | `planApplicantSendSmsAction` | **Ported** for the returned action: the `_for_xml_id` action dict is an input and its `context` key is replaced (not merged) with the applicant defaults (:11). Returning the action and opening it is the caller's. No Odoo test covers it; cases derive from the source. The composer context keys it sets are exercised by `test_mail_sms/tests/test_sms_composer.py:338-350` (`test_composer_batch_res_ids`, `default_res_ids`) and `:406-424` (`test_composer_mass_active_ids`, `default_composition_mode='mass'`), which build the composer directly rather than through this action. |
| action context | `11-15` | `buildApplicantSendSmsContext` | **Ported**: `default_composition_mode='mass'`, `default_mass_keep_log=True` and `default_res_ids=self.ids` (a copied list). The composer reads them (`sms/wizard/sms_composer.py:57` for `res_ids`, `:65` for `mass_keep_log`, `:49-53` for `composition_mode`); creating the composer is the caller's. Verified as above. |

The `ir.actions.act_window._for_xml_id('sms.sms_composer_action_form')` call
(:10) is not ported: it reads the action record
(`sms/wizard/sms_composer_views.xml:99-104`: name `Send SMS`,
`res_model sms.composer`, `view_mode form`, `target new`) and `_get_action_dict`
(`_for_xml_id` `odoo/addons/base/models/ir_actions.py:206-215`, then
`_get_action_dict` `:217-226`) filters its readable fields.
The port takes the resulting dict.

## Verified versus unknown

**Verified** by `packages/addon-hr-recruitment-sms/tests/` (6 tests across
one file): the three context defaults with an id list, an empty id list, the
copied (non-aliased) ids, the action fields kept with the context set, the
context replaced rather than merged, and the base action not mutated.
Expected values are transcribed from the Odoo source. No differential run
against a live Odoo is included in this slice.

**Unknown**:

- The exact dict `_for_xml_id` returns (readable-field filtering, computed
  `views`, `display_name`, `xml_id`): it is an input.
- The composer's behavior after it receives the context (mass sending,
  exclusion list, template rendering, logging): that is `addon-sms` /
  `addon-mail` and the wizard, not this addon.
- Internationalization of the action name and the views' bindings.
- Access rights on `hr.applicant` and `sms.composer`.

## Intentional differences

- The action is a plain readonly dict; Odoo mutates the `_for_xml_id` result
  in place, the port returns a new dict.
- `default_res_ids` is a `readonly number[]`, the JSON-facing form Odoo
  stores in the composer's `res_ids` Char field (see `docs/diff/sms-misc.md`
  on JSON-facing ids); the ORM record ids elsewhere are `bigint`.
- Context keys keep Odoo's names; the action's other keys are passed through
  unchanged.

## Evidence

- `odoo-old/addons/hr_recruitment_sms/models/hr_applicant.py`
- `odoo-old/addons/hr_recruitment_sms/__manifest__.py`,
  `views/hr_applicant_views.xml`, `views/res_config_settings_views.xml`
- `odoo-old/addons/sms/wizard/sms_composer.py`,
  `odoo-old/addons/sms/wizard/sms_composer_views.xml`
- `odoo-old/addons/test_mail_sms/tests/test_sms_composer.py`
- `odoo-old/odoo/addons/base/models/ir_actions.py` (`_for_xml_id`,
  `_get_action_dict`)
- The tests under `packages/addon-hr-recruitment-sms/tests/`
