# CRM master data

## Scope

Odoo 20 `crm.stage` and `crm.team` provide the CRM master data: stage
ordering, folded-stage handling, team visibility and the is-won change
warning; team capacity and monthly assignment totals from members, member
users and member companies, the team company check, the assignment-domain
check, alias creation values and the dashboard button name.

The rewrite's storage already exists (`packages/pkg-db/prisma/models/crm/crm.prisma`
for `CrmStage`, `packages/pkg-db/prisma/models/sales_team.prisma` for
`SalesTeam`, `CrmTeamMember` and `SalesTeamCrm`). Storage is not behavior.
This slice adds the pure behavior in `packages/addon-crm`: one root entry
point, `packages/addon-crm/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-crm` sits in tier 3 with `addon-account` and `addon-stock`, above
`addon-mail`/`addon-product`/`addon-analytic` (tier 2) and
`addon-base`/`addon-uom` (tier 1).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`. The ticket names `addons/crm/models/crm_stage.py` (85 lines)
and `addons/crm/models/crm_team.py` (837 lines); `crm.team` also inherits
`addons/sales_team/models/crm_team.py`, cited for the member and company
behaviors.

The ticket line about "invoiced targets" has no Odoo 20 counterpart: a search
for `invoiced_target` across `addons/crm`, `addons/sales_team` and
`addons/sale` finds no field or compute. It is recorded as **unknown / not
present** rather than claimed as parity.

"Ported" means the pure body is in `addon-crm` and unit-tested; it does not
mean the ORM wiring is ported.

## Method mapping

### `crm.stage` (`crm_stage.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_order = "sequence, name, id"` | `25` | `compareStages` | **Ported**, verified for sequence, name, id tie-breaks and a NULL sequence sorting last (PostgreSQL ASC default). Name collation is unknown (see below). |
| `fold` field | `34-35` | `getPipelineStages` | **Ported** as the candidate filter used by stage selection (`crm_lead.py:343` searches `('fold', '=', False)`) plus the `_stage_find` order (`crm_lead.py:1001` `order='sequence, id'`, `compareStageSelection`), not the record `_order`. The kanban folding UI is out of scope. |
| `_get_visible_stages_domain` | `39-42` | `getVisibleStagesDomain` | **Ported**: the `OR` of `team_ids in team_ids` and `team_ids = False`, as a tagged domain tree. |
| `_auto_init` | `44-51` | none | **Out of scope**: SQL sequence reset. |
| `_compute_team_count` | `53-55` | none | **Not ported**: the compute assigns the global `crm.team` count (`search_count([])`) to every stage, independent of the stage's own teams. There is no stage-dependent decision to keep; the count is display data. |
| `_onchange_is_won` | `57-68` | `computeIsWonWarning` | **Ported**, verified for an existing stage (warning) and a new stage (no origin, no warning). |
| `write` | `70-85` | none | **Out of scope**: DML. It writes probability 100 on won-stage leads or recomputes probabilities. |

### `crm.team` (`crm/models/crm_team.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_assignment_max` | `53-56` | `computeAssignmentMax` | **Ported**, verified against the Odoo case `test_crm_lead_assignment.py:43-44` (75 and 90) and `:483` (300 across teams). |
| `_compute_show_assignment_max` | `58-66` | `computeShowAssignmentMax` | **Ported**, verified below, at and above `MEMBER_MAX_LEAD_ASSIGNMENT_QUOTA` (30000, `crm_team_member.py:13`). |
| `_compute_assignment_enabled` | `68-75` | none | **Out of scope**: config parameter, cron lookup and context. |
| `_compute_lead_unassigned_count` | `77-84` | none | **Out of scope**: `_read_group`. |
| `_compute_opportunity_count` | `86-93` | none | **Out of scope**: `_read_group`. |
| `_compute_lead_all_assigned_month_count` | `95-99` | `computeLeadAllAssignedMonthCount` | **Ported**, verified for the sum and the strict `>` comparison against capacity. The member `lead_month_count` compute (`crm_team_member.py:90-98`) is a `_read_group` and stays out. |
| `_onchange_use_leads_opportunities` | `101-104` | `computeAliasNameOnModeChange` | **Ported**, verified for both modes off and one mode on. |
| `_constrains_assignment_domain` | `106-114` | `checkAssignmentDomain` | **Partially ported**: the decision (parse failure, or a failed search on a truthy domain) is pure and verified. Python `literal_eval` and the `crm.lead` search stay in the caller. |
| `write` | `120-129` | none | **Out of scope**: DML and alias defaults. |
| `unlink` | `131-166` | none | **Out of scope**: DML and scoring-frequency merge. |
| `_alias_get_creation_values` | `171-181` | `computeAliasCreationValues` | **Ported for the pure part**, verified for new and existing teams, both modes off, lead type with/without the group, preserved defaults and no input mutation. `alias_model_id` (ORM lookup) and `literal_eval` of the Char are not ported. |
| `_cron_assign_leads` | `187-209` | none | **Out of scope**: cron, search and assignment. |
| `action_assign_leads` | `211-246` | none | **Out of scope**: assignment process, mail log and client action. |
| `_action_assign_leads` | `248-280` | none | **Out of scope**: access check and assignment. |
| `_action_assign_leads_logs` | `282-347` | none | **Out of scope**: translated notification text. |
| `_allocate_leads` | `349-556` | none | **Out of scope**: ORM search, weighted random allocation, merge and commit. |
| `_auto_commit_if_not_test` | `554-556` | none | **Out of scope**: transaction commit. |
| `_allocate_leads_deduplicate` | `558-604` | none | **Out of scope**: duplicates, merge and DML. |
| `_get_lead_to_assign_domain` | `606-611` | none | **Out of scope**: a domain over leads; lead assignment is not in this slice. |
| `_assign_and_convert_leads` | `613-760` | none | **Out of scope**: assignment, conversion and commit. |
| `action_open_opportunities`, `action_open_unassigned_opportunities` | `762-776` | none | **Out of scope**: UI actions. |
| `_compute_dashboard_button_name` | `778-781` | `computeDashboardButtonName` | **Ported** as the name only, verified for a pipeline team ("Pipeline") and a non-pipeline team (base name). Dashboard data and graphs are out of scope. |
| `action_primary_channel_button` | `783-787` | none | **Out of scope**: UI action. |
| `get_team_switcher_data` | `793-837` | none | **Out of scope**: user access groups, team search, `_read_group` over stages and switcher domains. |

### `crm.team` inherited from `sales_team/models/crm_team.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_constrains_company_members` | `127-138` | `checkTeamCompanyMembers` | **Ported**, verified for an allowed member, a multi-company user including the team company, a member outside it, a user without company and a team without company (not checked). The port returns a descriptor instead of the translated `UserError`. |
| `_compute_is_membership_multi` | `140-143` | none | **Out of scope**: config parameter. |
| `_compute_member_ids` | `145-149` | `computeMemberIds` | **Ported**, verified that archived memberships are excluded (`crm_team_member_ids` uses `active_test=True`, `:110-113`) and users are unique. The Odoo m2m read order (`res.users._order = 'name, login'`) is not reproduced. |
| `_compute_member_warning` | `165-184` | none | **Out of scope**: UX warning over other-membership searches and translated names. |
| `_search_member_ids` | `186-192` | none | **Out of scope**: search domain. |
| `_compute_member_company_ids` | `196-201` | `computeMemberCompanyIds` | **Ported**, verified for a team company (limited to it) and no company (all companies). The company search is an input. |
| `_compute_is_favorite`, `_inverse_is_favorite` | `204-213` | none | **Out of scope**: user context and DML. |
| `_compute_dashboard_button_name` | `215-220` | `computeDashboardButtonName` (base name input) | **Ported** as the base value the CRM override replaces. |

## Verified versus unknown

**Verified** by `packages/addon-crm/tests/` (45 tests across the three master-data files: `crm-stage.test.ts`, `crm-team.test.ts`, `crm-team-members.test.ts`; 210 tests in the package): the
listed pure cases of stage ordering and folding, visible-stage domain, stage
team count and is-won warning; team capacity and show-capacity, monthly
assigned totals, member ids and companies, company-member consistency,
assignment-domain decision, alias name onchange and creation values, and the
dashboard button name. Expected values are transcribed from the Odoo source;
the capacity cases follow `test_crm_lead_assignment.py` and the stage order
follows `crm_stage_data.xml`. No differential run against a live Odoo is
included in this slice.

**Unknown**: ORM compute/store/depends wiring and recompute triggers,
multi-record recordsets, context and company-dependent values,
`active_test` outside the membership compute, translations, SQL constraints
and indexes, the database collation and jsonb ordering of translated names,
the Odoo m2m ordering of `member_ids`, Python `literal_eval` semantics, mail
alias serialization and defaults, the kanban fold rendering, access rules,
DML, assignment heuristics, dashboard data and UI actions/endpoints.

Evidence: `odoo-old/addons/crm/models/{crm_stage,crm_team,crm_team_member}.py`,
`odoo-old/addons/sales_team/models/crm_team.py`,
`odoo-old/addons/crm/tests/{common,test_crm_lead_assignment}.py`,
`odoo-old/addons/sales_team/tests/{common,test_sales_team,test_sales_team_membership}.py`,
`odoo-old/addons/crm/data/crm_stage_data.xml`,
`odoo-old/addons/crm/views/crm_lead_views.xml` (fold_field),
`odoo-old/odoo/orm/models.py` (`_order_to_sql`),
`packages/pkg-db/prisma/models/crm/crm.prisma`,
`packages/pkg-db/prisma/models/sales_team.prisma` and the tests under
`packages/addon-crm/tests/`.

## Intentional differences

- Odoo's `False` many2one or empty recordset is `null`; ids are opaque
  `bigint` values.
- Checks return a string or `null` instead of raising
  `UserError`/`ValidationError`; the port's messages are descriptors, not
  Odoo's full translated report.
- `_read_group`, `search` and `search_count` results are inputs, not ORM
  calls.
- `compareStages` compares names by code unit; Odoo orders the stored
  translated value in PostgreSQL.
- `computeMemberIds` returns unique user ids in first-membership order.
- `computeAliasCreationValues` returns new objects and takes the alias
  defaults already parsed; Odoo mutates the `literal_eval` result.
- `checkAssignmentDomain` takes the `literal_eval` outcome and the search
  outcome as inputs.
- `crm.team` has no `display_name` compute and no `invoiced_target`
  compute in Odoo 20 (checked in `crm_team.py`): the ticket's "display name,
  members, invoiced targets" list is therefore recorded as not applicable for
  those two, with members ported.
