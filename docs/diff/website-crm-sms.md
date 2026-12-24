# Website CRM SMS

## Scope

Odoo 20 `website_crm_sms` ("Send SMS to Visitor with leads") extends
`website.visitor` with two methods, `_check_for_sms_composer` and
`_prepare_sms_composer_context`. The whole addon is 28 lines in
`addons/website_crm_sms/models/website_visitor.py` plus i18n; its manifest
depends on `website_sms` and `crm` and is `auto_install`.

This slice adds `packages/addon-website-crm-sms`, a deep module with one root
entry point, `index.ts`, and `lib/` private. It sits in tier 5 of
`.dependency-cruiser.cjs` (above `addon-crm`, tier 3, and `addon-sms`, tier
4), matching the Odoo manifest dependencies: `website_sms` brings the visitor
composer and `crm` brings the lead model. It declares no workspace
dependency: the only crm helper it calls, `_sort_by_confidence_level`, is not
exported by `@odoo/addon-crm`, so the heuristic is reimplemented inside the
package. Tests import only the root entry point.

Out of scope: i18n (48 `.po` files), the manifest, the `website.visitor`
`lead_ids` field storage and the `mobile` compute (both `website_crm`),
`action_send_sms` and the composer action (`website_sms`), views (this addon
ships none) and every ORM/DML operation. Pure functions take those results as
plain values.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_crm_sms/models/website_visitor.py` unless
stated otherwise).

"Ported" means the pure body is in `addon-website-crm-sms` and unit-tested;
it does not mean the ORM wiring or the composer action is ported.

## Method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_check_for_sms_composer` | `:10-16` | `checkForSmsComposer` | **Ported, verified**: returns the super check, or true when a lead's phone equals the visitor mobile (the filtered and sorted selection is only tested for emptiness, `:12-15`). The super result is an input (`superCheck`) because website_sms's `bool(partner.phone)` (`website_sms/models/website_visitor.py:11-15`) belongs to that addon. Evidence: `packages/addon-website-crm-sms/tests/visitor-sms.test.ts`, 5 tests. No Odoo test asserts this method directly; the two Odoo tests go through `action_send_sms` (`:28`). |
| `_prepare_sms_composer_context` | `:18-28` | `prepareSmsComposerContext` | **Ported, verified**: without a partner and with a matching lead it returns `{default_res_model: 'crm.lead', default_res_id: lead.id, number_field_name: 'phone'}` (`:23-27`); otherwise the super context is returned unchanged. The super context is an input (`fallbackContext`) because website_sms's `res.partner` defaults (`website_sms/models/website_visitor.py:17-23`) belong to that addon. Evidence: `tests/visitor-sms.test.ts`, 7 tests, porting `test_sms_composer_on_website_visitor_without_partner` (`tests/test_website_visitor.py:21-32`) and `test_sms_composer_on_website_visitor_with_partner` (`:34-46`) for the context keys they assert. |
| `lead_ids.filtered(lambda l: l.phone == self.mobile)._sort_by_confidence_level(reverse=True)` | `:13`, `:20`; `addons/crm/models/crm_lead.py:1923-1945` | `selectSmsComposerLead` | **Ported, verified**: phone equality on the field values and the five-part descending key (not lost, opportunity, stage sequence, probability, `-id`, key `:1938-1943`). Evidence: `tests/lead-confidence.test.ts`, 12 tests. No Odoo test covers this ordering; the cases derive from the key and its docstring heuristics. |

## Gaps

- `website.visitor.lead_ids` (`website_crm/models/website_visitor.py:10`) is a
  Many2many storage field with an access group; the port takes the lead values
  as an array.
- `website.visitor.mobile` and `email` are computed by `website_crm`'s
  `_compute_email_phone` (`:18-31`); the port takes `mobile` as an input.
- `action_send_sms` (`website_sms/models/website_visitor.py:25-40`) is not
  ported: the `UserError` when the check fails, the merge into
  `self.env.context` and the `ir.actions.act_window` dict belong to
  website_sms. The two decisions it calls are ported here.
- The super implementations (`_check_for_sms_composer` `:11-15` and
  `_prepare_sms_composer_context` `:17-23`) are caller inputs, not ported.
- Translations of the Odoo strings ("Send SMS", the `UserError` message): 48
  `.po` files, not ported.
- No differential run against a live Odoo: expected values come from the
  pinned source and the two Odoo tests.

## Unknown

- Odoo Char empty values: the port accepts `string | false` and compares with
  strict equality, which matches Python `==` for two false values and for
  equal strings. A mix of `''` and `false` for the same empty field would
  behave differently.
- `_origin.id`: the sort key uses it; the port uses `id`, which is the same
  for a persisted lead.
- NaN probability and a missing stage are not modelled beyond `false` sorting
  as 0 (Python `False == 0`).

## Intentional differences

- Recordsets become readonly arrays of plain values; `False` is `false`; ids
  are numbers.
- The descending sort is a stable comparator, matching Python's
  `sorted(reverse=True)` tie order.
- The fallback context is returned as the same object; the lead context is a
  new object. Odoo builds both as fresh dicts.
- Context keys keep Odoo's snake_case names.

## Evidence

- `odoo-old/addons/website_crm_sms/models/website_visitor.py`,
  `__manifest__.py`, `tests/test_website_visitor.py`
- `odoo-old/addons/website_sms/models/website_visitor.py`
- `odoo-old/addons/website_crm/models/website_visitor.py`
- `odoo-old/addons/crm/models/crm_lead.py` (`_sort_by_confidence_level`)
- The tests under `packages/addon-website-crm-sms/tests/`
