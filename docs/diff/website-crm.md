# Website CRM (Contact Form)

## Scope

Odoo 20 `website_crm` ("Contact Form") generates CRM leads from website
forms. Its Python side is three model files (`models/crm_lead.py`,
`models/website_visitor.py`, `models/website.py`) plus the form controller
(`controllers/website_form.py`). The rewrite's storage already has the
relations these methods fill: `WebsiteVisitor` and `CrmLeadWebsiteVisitor`
in `packages/pkg-db/prisma/models/website/website.prisma` and
`packages/pkg-db/prisma/models/crm/crm.prisma`; storage is not behavior.

This slice adds the pure behavior in `packages/addon-website-crm`: one root
entry point, `packages/addon-website-crm/index.ts`, with `lib/` private.
Tests import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-website-crm` sits in tier 4, above
`addon-crm` (tier 3) and `addon-utm` (tier 2), because in Odoo it depends on
`website`, `crm` and (through the controller) `phone_validation`. It
declares no workspace dependency: every port takes plain values.

There is no `addon-website` package in this repository, so the base
`website.visitor` methods (`_compute_email_phone`, the message composer,
`_inactive_visitors_domain`, `_merge_visitor`) are not ported here. The
functions take the base outcome as input where the override builds on it, and
return `null` where Odoo falls back to `super()`.

Out of scope for this addon: controllers (see below), ORM writes and merges,
mail/chatter, the cron, views, data, security, static assets and i18n.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_crm/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure body is in `addon-website-crm` and unit-tested; it
does not mean the ORM wiring, searches, writes or translations around it are
ported.

## Method mapping

### `crm.lead` (`models/crm_lead.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `visitor_ids` | `10` | none | **Storage only**: the relation table exists in `pkg-db` (`CrmLeadWebsiteVisitor`). |
| `visitor_page_count` | `11` | `computeVisitorPageCount` | **Storage only** field plus the **ported** compute mapping; the column is not in `pkg-db`. |
| `_compute_visitor_page_count` | `13-30` | `computeVisitorPageCount` in `lib/page-views.ts` | **Ported** for the value mapping: the SQL rows are keyed by lead and every lead without a row gets 0. Out of scope: the flushes and the SQL query. Evidence: `tests/page-views.test.ts`, 2 tests. |
| `action_redirect_to_page_views` | `32-39` | `planVisitorPageViewsAction` in `lib/page-views.ts` | **Ported** for the action domain and the grouping decision (more than 15 track rows and more than one page). The `ir.actions` xml lookup and action dict stay in the caller. Evidence: `tests/page-views.test.ts`, 5 tests. |
| `_merge_get_fields_specific` | `41-45` | `planVisitorIdsMergeField` in `lib/merge.ts` | **Ported** for the added field only: `visitor_ids` becomes `(6, 0, leads.visitor_ids.ids)`. The other merge fields come from `crm.lead` and are not ported in `addon-crm`; the merge itself is the caller. Odoo case: `test_crm_lead_merge.py:12`; evidence `tests/merge.test.ts`, 3 tests. |
| `website_form_input_filter` | `47-64` | `filterWebsiteFormInputValues` in `lib/lead-form.ts` | **Ported**: partner key drops email/phone, the medium/team/user fallback chains, and the lead type from the team or the Leads feature group. `request` is unused by Odoo. The `default_get`, the UTM reference lookup and the team browse are caller inputs. Odoo case: `test_website_crm.py:67`; evidence `tests/lead-form.test.ts`, 9 tests. |

### `website.visitor` (`models/website_visitor.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `lead_ids` | `10` | none | **Storage only**: the relation table exists in `pkg-db`. |
| `lead_count` | `11` | `computeLeadCount` | **Storage only** field plus the ported compute. |
| `_compute_lead_count` | `13-16` | `computeLeadCount` in `lib/visitor-merge.ts` | **Ported**: the length of the `lead_ids` recordset. Evidence: `tests/visitor-merge.test.ts`, 1 test. |
| `_compute_email_phone` | `18-31` | `computeEmailPhone` in `lib/visitor-contact.ts` | **Partially ported**: the lead fallback of the override. The base partner compute (`website/models/website_visitor.py:104-119`) is an input (`partnerEmailNormalized`, `partnerPhone`); `email_normalized` is supplied per lead. Multi-visitor batching is not modelled (each call decides one visitor). Odoo case: `test_website_visitor.py:25`; evidence `tests/visitor-contact.test.ts`, 5 tests. |
| `_check_for_message_composer` | `33-43` | `planMessageComposerCheck` in `lib/visitor-contact.ts` | **Ported** for the decision: super wins; with leads the composer is offered, and only when no lead has a partner is the first recordset lead's missing partner planned and assigned to the visitor. The partner creation and writes are the caller. Evidence: `tests/visitor-contact.test.ts`, 4 tests. |
| `_inactive_visitors_domain` | `45-47` | `computeInactiveVisitorsDomain` in `lib/visitor-merge.ts` | **Ported** as a domain tree: the base domain AND `('lead_ids', '=', False)`, so visitors tied to leads are never unlinked. The base domain (`website/models/website_visitor.py:336-350`) and the search/unlink are caller-side. Odoo case: `test_website_visitor.py:74`; evidence `tests/visitor-merge.test.ts`, 2 tests. |
| `_merge_visitor` | `49-56` | `planVisitorMergeLeadLinks` in `lib/merge.ts` | **Ported** for the `(4, id)` lead-link commands; an empty `lead_ids` skips the write. The base merge (moving tracked pages and unlinking) is not ported. Odoo case: `test_website_visitor.py:89`; evidence `tests/merge.test.ts`, 2 tests. |
| `_prepare_message_composer_context` | `58-69` | `prepareMessageComposerContext` in `lib/visitor-contact.ts` | **Ported** for the lead context: with no visitor partner, the best-confidence lead is the `res_id` and the first partner in that order is the recipient. Returning `null` means Odoo falls back to the base `res.partner` context (`website/models/website_visitor.py:192-197`). Evidence: `tests/visitor-contact.test.ts`, 5 tests. |

### `website` (`models/website.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_crm_default_team_domain` | `10-13` | `computeCrmDefaultTeamDomain` in `lib/website.ts` | **Ported**: without `crm.group_use_lead` the domain is `use_opportunities = True`, otherwise `use_leads = True`. The group check is an input. Evidence: `tests/website.test.ts`, 2 tests. |
| `crm_default_team_id` | `15-18` | none | **Storage only** plus the ported domain; the many2one is not in `pkg-db`. |
| `crm_default_user_id` | `19-21` | none | **Storage only**: the `share = False` domain is a static field domain, not a decision; the many2one is not in `pkg-db`. |

### Supporting port: `crm.lead._sort_by_confidence_level`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_sort_by_confidence_level` | `odoo-old/addons/crm/models/crm_lead.py:1923-1945` | `compareLeadsByConfidence`, `sortLeadsByConfidence` in `lib/lead-sort.ts` | **Ported** because both composer decisions call it with `reverse=True` and `addon-crm` does not port it. The tuple key is `(opportunity or active, opportunity, stage sequence, probability, -id)`; reverse keeps Python's stable-sort semantics. Evidence: `tests/lead-sort.test.ts`, 8 tests. |

### Controller (`controllers/website_form.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_country` | `11-21` | none | **Out of scope**: controller and geoip request data. |
| `_handle_website_form` | `24-56` | none | **Out of scope**: controller; phone formatting is `phone_validation` and the geoip state search is ORM. |
| `insert_record` | `58-91` | none | **Out of scope**: controller; partner propagation, company and language defaults are writes. |

### Data, views, security, static and i18n

**Out of scope**: `data/` (merge template and actions), `views/`,
`security/`, `static/` and `i18n/` are XML/assets/translations. The
`__manifest__.py` dependency list is the source of the tier order.

## Verified versus unknown

**Verified** by `packages/addon-website-crm/tests/` (48 tests across seven
files): the form-filter branches (partner key, medium/team/user chains, both
lead-type paths, no input mutation); page-view counts and the grouping
boundaries; the visitor-id merge command and lead-link commands; the
confidence order components, reverse stability and the merge-test lead order;
the full `test_compute_email_phone` sequence plus the composer check and
context branches; and the inactivity domain AND. Expected values are
transcribed from the Odoo source or asserted by the cited Odoo tests; no
differential run against a live Odoo is included.

**Unknown**: ORM compute/store/`depends` wiring and recompute triggers;
multi-record recordsets and batch side effects; recordset ordering of
many2many sets (the port keeps first appearance); PostgreSQL collation and
jsonb translated names; the actual `_handle_partner_assignment` partner
creation; the base `website.visitor` compute and context; translations
(messages and names are English in the port); the controller request/geoip
state; access rules; and everything in the out-of-scope list.

## Intentional differences

- Odoo's `False` is `false` in the port; record ids are `bigint` values and
  empty many2one values are `false`.
- The form filter returns a new values dict instead of mutating the input,
  and returns the narrowed lead type next to it.
- Domains are tagged trees (`{op: 'condition', field, operator, value}`)
  instead of Odoo's prefix lists; `Domain & Domain` becomes an `and` group.
- x2many commands are the Odoo tuples: `(6, 0, ids)` and `(4, id)`.
- `_prepare_message_composer_context` returns `null` for the base
  `res.partner` context instead of rebuilding `website.visitor`'s values.
- `action_redirect_to_page_views` returns the domain and grouping decision
  instead of an action dict; the non-grouping branch keeps Odoo's untouched
  action context.
- Odoo documents the order of a `mapped` recordset as arbitrary
  (`odoo/orm/models.py:5608-5610`). The port keeps the first appearance for
  `leads.visitor_ids.ids` and `sorted_leads.mapped('partner_id')`.

Evidence: `odoo-old/addons/website_crm/models/{crm_lead,website_visitor,website}.py`,
`odoo-old/addons/website_crm/controllers/website_form.py`,
`odoo-old/addons/website_crm/tests/{test_crm_lead_merge,test_website_crm,test_website_visitor}.py`,
`odoo-old/addons/crm/models/crm_lead.py`,
`odoo-old/addons/website/models/website_visitor.py`,
`packages/pkg-db/prisma/models/{website/website,crm/crm}.prisma` and the tests
under `packages/addon-website-crm/tests/`.
