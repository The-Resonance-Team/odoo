# Website SMS

## Scope

Odoo 20 `website_sms` (Send SMS to Visitor) extends `website.visitor` with
the three methods that open the SMS composer for a visitor linked to a partner
with a phone number. It is one 40-line Python file,
`addons/website_sms/models/website_visitor.py`, plus three inherited views
and i18n. This slice adds the pure behavior in
`packages/addon-website-sms`: one root entry point,
`packages/addon-website-sms/index.ts`, with `lib/` private. Tests import
only that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-website-sms` sits in tier 5, above `addon-sms` (tier 4), matching the
`website_sms` manifest dependencies (`website`, `sms`). `addon-website` is
not in this worktree's tier list (the website core is ported on its own
branch), and the port takes plain values, so the package declares no
workspace dependency: the tier order, not an import, represents the Odoo
dependency.

Out of scope: the views, i18n, the manifest and ORM/DML. The `mobile` field
the views show is `website.visitor`'s `_compute_email_phone` in the
`website` addon, not this addon, and the SMS composer the action opens is in
the `sms` addon.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_sms/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-website-sms` and unit-tested; it
does not mean the ORM wiring, the action opening or the SMS send is ported.

## Method mapping

### `website.visitor` (`models/website_visitor.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_check_for_sms_composer` | `11-15` | `checkForSmsComposer` | **Ported**: `bool(self.partner_id.phone)` (:15). The port takes the phone value, so the inheritance hook stays the caller's (:13-14). The downstream `website_crm_sms` override (leads) is another addon and is not ported. Evidence: `tests/visitor-sms.test.ts`, 4 tests. |
| `_prepare_sms_composer_context` | `17-23` | `prepareSmsComposerContext` | **Ported**: the four context keys (:18-23), `default_res_id` from `partner_id.id` (:20). An empty partner is Odoo's False. Evidence: `tests/visitor-sms.test.ts`, 2 tests. |
| `action_send_sms` | `25-40` | `planSendSmsAction` | **Ported** for the whole body: `ensure_one` (:26), the phone check and UserError (:27-28), the context copy and update (:29-32) and the returned action dict (:33-40). The port returns a failed plan instead of raising Odoo's ValueError / UserError; the caller raises and opens the action. Odoo test: `website_crm_sms/tests/test_website_visitor.py:34-46` (a dependent addon) asserts the partner branch, `res_model == 'sms.composer'` (:44), `context['default_res_model'] == 'res.partner'` (:45) and `context['default_number_field_name'] == 'phone'` (:46). Evidence: `tests/visitor-sms.test.ts`, 7 tests. |

### Views (`views/website_visitor_views.xml`)

| Odoo 20 view | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `website_visitor_view_form` | `3-13` | none | **Out of scope**: a view. The header button calls `action_send_sms` and is invisible without `mobile` (:8-11). |
| `website_visitor_view_kanban` | `15-29` | none | **Out of scope**: a view. It adds the `mobile` phone field (:20-22) and an SMS button (:23-27). |
| `website_visitor_view_tree` | `31-41` | none | **Out of scope**: a view. The button follows `action_send_mail` (:36-39). |

### Manifest and translations

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| manifest | `__manifest__.py:2-15` | none | **Out of scope**: `depends ['website', 'sms']` (:8), `auto_install` (:12), the view data (:9-11). The tier order represents the dependencies. |
| translations | `i18n/` | none | **Out of scope**: i18n. The port keeps the English source strings. |

## Verified versus unknown

**Verified** by `packages/addon-website-sms/tests/visitor-sms.test.ts`
(13 tests): the phone truthiness including the empty string, an unset value
and a blank string; the partner context with a bigint id and without a
partner; the complete action dict; the empty and multi-record `ensure_one`
messages; `ensure_one` before the phone check; the exact UserError message;
the env context keys kept with the composer defaults overriding them; and the
env context not mutated or aliased. Expected values are transcribed from the
Odoo source. No differential run against a live Odoo is included.

**Unknown**:

- The composer's behavior after it receives the context (recipient
  resolution, number sanitization, sending and logging): that is `addon-sms`
  and the wizard, not this addon.
- The `mobile` compute the views show, and the views' rendering.
- Access rights on `website.visitor`, `res.partner` and `sms.composer`.
- The translations of the action name and the UserError message.

## Intentional differences

- Odoo's `False` is `null`. Record ids are `bigint` inputs, while the
  composer's JSON-facing `default_res_id` is a plain number, as Odoo stores it
  in its Integer field.
- `action_send_sms` returns a failed plan
  (`{ ok: false, reason, message }`) instead of raising Odoo's ValueError
  (`ensure_one`) or UserError (no phone); the caller raises.
- The action name and the error message are the English source strings.
- The action is a plain readonly dict; the context is a new object, as
  `dict(self.env.context)` is.

## Evidence

- `odoo-old/addons/website_sms/models/website_visitor.py`,
  `views/website_visitor_views.xml`, `__manifest__.py`
- `odoo-old/addons/website/models/website_visitor.py` (`mobile` compute)
- `odoo-old/addons/website_crm_sms/models/website_visitor.py`,
  `tests/test_website_visitor.py`
- `odoo-old/addons/sms/wizard/sms_composer.py`
- `odoo-old/odoo/orm/models.py` (`ensure_one`, `5417-5428`)
- The tests under `packages/addon-website-sms/tests/`
