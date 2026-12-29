# CRM Gamification behavior

Pure `gamification_sale_crm` behavior lives in
`packages/addon-gamification-sale-crm/lib/` and is exported from
`@odoo/addon-gamification-sale-crm`. The functions take plain values: no ORM,
recordset, database or translation. Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`
(`addons/gamification_sale_crm/` unless stated otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a running
Odoo.

## Scope

At the pin the addon has no Python model code and no JavaScript: `__init__.py`
is the license header only, and the tree is `__manifest__.py`, `data/` (two
XML files) and `i18n/`. There is no `models/`, `views/`, `controllers/`,
`static/` or `tests/`. The port therefore covers the addon's data records as
typed plain values and the domain decisions those records encode. Record
creation, the gamification engine that consumes the records, views, assets and
translations stay with the caller.

The manifest depends on `gamification` and `sale_crm`;
`addon-gamification-sale-crm` is declared in tier 6 of
`.dependency-cruiser.cjs`, above `addon-sale-crm` (tier 5), the same
manifest-based placement `addon-sale-sms` uses. `gamification` is not ported
in this repo. The package imports no other package: its values are
self-contained data, so no workspace dependency is declared.

## Method mapping

| Odoo 20 item | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `__init__.py` | `1-2` | none | **Out of scope**: the license header only. |
| manifest | `__manifest__.py:3-12` | none | **Out of scope**: `depends ['gamification', 'sale_crm']`, `auto_install True`, and the data/demo files. The tier order represents the dependencies; the data files are ported below. |
| `definition_crm_tot_invoices` | `data/gamification_sale_crm_data.xml:5-18` | `CRM_GOAL_DEFINITIONS` in `lib/goal-definitions.ts` | **Ported, verified**: the record values (sum, monetary, invoice report price subtotal and invoice date, batch on invoice user) and its domain (non-cancelled customer invoices). `tests/goal-definitions.test.ts` (1 test), domain in `tests/goal-domains.test.ts` (1 test). |
| `definition_crm_nbr_new_leads` | `data/gamification_sale_crm_data.xml:19-32` | `CRM_GOAL_DEFINITIONS` | **Ported, verified**: count of leads or opportunities by create date, batched on the lead user. The `field_date_id` `search=` domain is resolved to `crm.field_crm_lead__create_date`. `tests/goal-definitions.test.ts` (1 test), domain in `tests/goal-domains.test.ts` (1 test). |
| `definition_crm_lead_delay_open` | `data/gamification_sale_crm_data.xml:33-47` | `CRM_GOAL_DEFINITIONS` | **Ported, verified**: sum of `day_close` on leads by `date_closed`, lower is better, suffix days. `tests/goal-definitions.test.ts` (1 test), domain in `tests/goal-domains.test.ts` (1 test). |
| `definition_crm_lead_delay_close` | `data/gamification_sale_crm_data.xml:48-63` | `CRM_GOAL_DEFINITIONS` | **Ported, verified**: sum of `day_open` by `date_open`, lower is better, empty domain. `tests/goal-definitions.test.ts` (1 test), domain in `tests/goal-domains.test.ts` (1 test). |
| `definition_crm_nbr_new_opportunities` | `data/gamification_sale_crm_data.xml:64-76` | `CRM_GOAL_DEFINITIONS` | **Ported, verified**: count of opportunities by opening date. `tests/goal-definitions.test.ts` (1 test), domain in `tests/goal-domains.test.ts` (1 test). |
| `definition_crm_nbr_sale_order_created` | `data/gamification_sale_crm_data.xml:77-89` | `CRM_GOAL_DEFINITIONS` | **Ported, verified**: count of sale orders not in draft, sent or cancel, by order date, batched on the order user. `tests/goal-definitions.test.ts` (1 test), domain in `tests/goal-domains.test.ts` (1 test). |
| `definition_crm_nbr_paid_sale_order` | `data/gamification_sale_crm_data.xml:90-101` | `CRM_GOAL_DEFINITIONS` | **Ported, verified**: count of paid or in-payment customer invoices by invoice date. `tests/goal-definitions.test.ts` (1 test), domain in `tests/goal-domains.test.ts` (1 test). |
| `definition_crm_tot_paid_sale_order` | `data/gamification_sale_crm_data.xml:102-116` | `CRM_GOAL_DEFINITIONS` | **Ported, verified**: the same domain and refs, monetary; Odoo's XML keeps `computation_mode` at `count` although `field_id` is set, and the port keeps that value. `tests/goal-definitions.test.ts` (1 test), shared domain in `tests/goal-domains.test.ts` (1 test). |
| `definition_crm_nbr_customer_refunds` | `data/gamification_sale_crm_data.xml:117-129` | `CRM_GOAL_DEFINITIONS` | **Ported, verified**: count of non-cancelled customer credit notes, lower is better, suffix invoices. `tests/goal-definitions.test.ts` (1 test), domain in `tests/goal-domains.test.ts` (1 test). |
| `definition_crm_tot_customer_refunds` | `data/gamification_sale_crm_data.xml:130-147` | `CRM_GOAL_DEFINITIONS` | **Ported, verified**: sum of the refund subtotal, monetary, higher is better (the total is negative). `tests/goal-definitions.test.ts` (1 test), shared domain in `tests/goal-domains.test.ts` (1 test). |
| `challenge_crm_sale` | `data/gamification_sale_crm_data.xml:148-155` | `CRM_CHALLENGES` in `lib/challenges.ts` | **Ported, verified**: monthly, ranking visibility, weekly report, users filtered on the salesman group. `tests/challenges.test.ts` (1 test). |
| `challenge_crm_marketing` | `data/gamification_sale_crm_data.xml:156-164` | `CRM_CHALLENGES` | **Ported, verified**: as above. `tests/challenges.test.ts` (1 test). |
| `line_crm_sale1` | `data/gamification_sale_crm_data.xml:165-171` | `CRM_CHALLENGE_LINES` in `lib/challenges.ts` | **Ported, verified**: total invoiced, target 20000, sequence default 1. `tests/challenges.test.ts` (1 test). |
| `line_crm_marketing1` | `data/gamification_sale_crm_data.xml:172-177` | `CRM_CHALLENGE_LINES` | **Ported, verified**: new leads, target 7, sequence 1. `tests/challenges.test.ts` (1 test). |
| `line_crm_marketing2` | `data/gamification_sale_crm_data.xml:178-183` | `CRM_CHALLENGE_LINES` | **Ported, verified**: lead delay, target 15, sequence 2. `tests/challenges.test.ts` (1 test). |
| `line_crm_marketing3` | `data/gamification_sale_crm_data.xml:184-190` | `CRM_CHALLENGE_LINES` | **Ported, verified**: new opportunities, target 5, sequence 3. `tests/challenges.test.ts` (1 test). |
| line ordering | `gamification_challenge_line.py` `_order = "sequence, id"` | `getChallengeLines` | **Ported, verified**: sequence order, declaration order standing in for id. `tests/challenges.test.ts` (1 test). |
| `user_domain` group ref | `data/gamification_sale_crm_data.xml:151,161` | `buildChallengeUserDomain` | **Ported, verified**: `all_group_ids in [id]` from a caller-supplied salesman group id. `tests/challenges.test.ts` (1 test). |
| domain evaluation | the `domain` fields of the ten definitions | `matchesDomain` in `lib/domain.ts` | **Ported, verified**: prefix `&`, `|`, `!` and the operators `=`, `!=`, `in`, `not in`, with SQL NULL semantics and x2many intersection. `tests/domain.test.ts` (12 tests). |
| demo challenge state | `data/gamification_sale_crm_demo.xml:4-6` | none | **Out of scope**: a demo-only write of `state = inprogress`; there is no pure decision to port. |
| translations | `i18n/` | none | **Out of scope**: i18n. All strings in the port are English. |

## Gaps

- The data records are storage-backed: the port keeps their values but does
  not create `gamification.goal.definition`, `gamification.challenge` or
  `gamification.challenge.line` rows. The XML importer and a seed layer are
  not ported.
- The `gamification` engine is not ported: goal computation (count or sum over
  the domain, batch grouping by the distinctive field, `safe_eval` of
  `user.id`), goal state and condition checking, and challenge state, period
  and report scheduling. Only the definitions' data and the domain matching
  are ported.
- `batch_user_expression` is stored as the string `user.id`, not evaluated.
- `user_domain`'s `ref('sales_team.group_sale_salesman')` is not resolved;
  the caller passes the group id to `buildChallengeUserDomain`.
- `field_date_id` on `definition_crm_nbr_new_leads` is set by a `search=`
  domain (`[('model','=','crm.lead'),('name','=','create_date')]`); the
  resolved xmlid is ported, the search is the caller's.
- Only the domain operators the data uses are ported. Relational paths, date
  operators, `child_of`, `ilike` and the other Odoo operators are not.
- `matchesDomain` models SQL evaluation for NULL: `!=`, `in` and
  `not in` do not match a NULL field. Odoo's in-memory `filtered_domain`
  differs for `False`.
- No runtime differential against Odoo was run: expected values come from the
  pinned XML.
- Translations are not ported.
- The demo data is not ported.

## Intentional differences

- Odoo's Python tuples in domains are TypeScript arrays.
- Model and field references are xmlid strings, not database ids; the caller
  resolves them.
- `condition` and `sequence` are stored as effective values (model defaults
  applied), not as the sparse XML values.
- The challenge user domain is built from a caller-supplied group id rather
  than embedded in the challenge record.

## Evidence

- `odoo-old/addons/gamification_sale_crm/__init__.py`, `__manifest__.py`,
  `data/gamification_sale_crm_data.xml`, `data/gamification_sale_crm_demo.xml`
- `odoo-old/addons/gamification/models/gamification_goal.py` (the definition
  domain is evaluated by `_read_group` / `search_count`)
- `packages/addon-gamification-sale-crm/tests/` (47 tests in 4 files)
