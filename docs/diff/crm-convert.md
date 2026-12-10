# CRM lead conversion

## Scope

Odoo 20 converts a lead into an opportunity: it selects the sales team and
stage, decides whether a customer is kept or created, prepares the
`res.partner` values, assigns salesmen round-robin, and forces the won stage or
the lost reason. This slice ports the pure bodies into `packages/addon-crm`,
one root entry point `packages/addon-crm/index.ts` with `lib/` private
(`lib/convert.ts` for conversion and partner values, `lib/convert-won-lost.ts`
for the won/lost decisions). Tests import only that root file.

Storage already exists (`CrmLead`, `CrmStage`, `CrmLostReason`, `SalesTeam`
in `packages/pkg-db/prisma/models/crm/crm.prisma` and
`packages/pkg-db/prisma/models/sales_team.prisma`); storage is not behavior.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/crm/models/crm_lead.py`, `crm_stage.py`,
`wizard/crm_lead_lost.py` unless stated otherwise). Line numbers are that
checkout's.

"Ported" means the pure body is in `addon-crm` and unit-tested; it does not
mean the ORM wiring, the searches, the mail/chatter or the DML around it is
ported.

## Method mapping

### Conversion values (`crm_lead.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `convert_opportunity` (skip rule) | `1833-1835` | `canConvertOpportunity` | **Ported**: an inactive or already won lead is not converted. Odoo case `test_crm_lead_convert.py:126-151`. |
| `_convert_opportunity_data` (team) | `1819` | `computeConvertTeamId` | **Ported**: `team_id if team_id else self.team_id.id`, the team the stage search uses. Gap: the `_stage_find` search is the caller's. Odoo case `test_crm_lead_convert.py:165-173`. |
| `_convert_opportunity_data` (values) | `1820-1829` | `computeConvertOpportunityValues` | **Ported**: `type`, `date_conversion` and the conditional `partner_id`/`stage_id` writes. The partner is written only when it differs (existing partner kept) and a missing stage is replaced by the found one. Gap: `_stage_find` and `env.cr.now()` are caller inputs. Odoo cases `test_crm_lead_convert.py:103-124`, `:289-311`, `:519-...`. |

### Partner creation and assignment (`crm_lead.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_create_customer` | `1965-1986` | `computeCreateCustomer` | **Ported** for the branch: contact name (or parsed email name) creates a contact under the lead partner, an existing partner is reused, otherwise a partner named after the lead is created. Gaps: `res.partner.create`, `clean_context` and `parse_contact_from_email`; the parsed name is an input. Odoo cases `test_crm_lead_convert.py:345-386`, `test_crm_lead.py:859-877`. |
| `_prepare_customer_values` | `2006-2038` | `computeCustomerPartnerValues` | **Ported**: name, user (context default first), comment, phone, first email, function, address, website, parent, `type` contact, `parent_name` without a parent, `lang` only for an active language. Gaps: `tools.email_split` (first email is an input), the `res.lang` lookup, and `res.partner.create` consuming `parent_name` (`odoo-old/odoo/addons/base/models/res_partner.py:1059-1064`). Odoo cases `test_crm_lead_convert.py:216-247`, `:195-214`. |
| `_handle_partner_assignment` | `1844-1858` | `computePartnerAssignment` | **Ported** for the per-lead partner decision: forced partner first, then the created one when `create_missing` and still empty. The writes are out of scope. Odoo cases `test_crm_lead_convert_mass.py:61-111`, `:133-158`, `test_crm_lead.py:876-877`. |
| `_handle_salesmen_assignment` | `1860-1882` | `computeSalesmenAssignment` | **Ported** for the round-robin decision (`lead_ids[idx::steps]`) and the team written with each group, or alone without salesmen. The writes are out of scope. Odoo case `test_crm_lead_convert_mass.py:26-58`. |
| `_find_matching_partner` | `1950-1963` | none | **Gap**: `email_normalize` is not ported and `_partner_find_from_emails_single` is a partner search; both are the caller's. |
| `_get_customer_information` | `1988-2004` | none | **Gap**: batch dictionary keyed by email, with `_prepare_customer_values` filtered of falsy values and the email; used by the mail customer creation path. |

### Won and lost (`crm_lead.py`, `crm_stage.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `action_set_won` | `1057-1081` | `computeWonStageWrite` | **Ported** for the stage choice and the written values: the first won stage above the current sequence, else the last at or below, then `stage_id` and `probability` 100. Gaps: `_stage_find` (won stages are inputs in `sequence, id` order), the grouping of leads by chosen stage and the writes. Odoo cases `test_crm_lead.py:560-579`, `test_crm_pls.py:761-763`. |
| `write` (won-stage forcing) | `764-784` | `computeStageChange` in `lib/dates.ts` | **Ported** in the wave-7 probability slice: a won stage forces `active`, `probability` and `automated_probability` 100. See [CRM probability](crm-probability.md). |
| `action_set_lost` | `1051-1055` | `computeLostWriteValues` | **Ported** for the written values: `lost_reason_id` from the wizard plus `probability` 0 and `automated_probability` 0, which win over additional values. Gaps: other additional values are the caller's; the archive (`active` False, `odoo/orm/models.py:5282-5292`) is a separate write. Odoo cases `test_crm_lead_convert.py:526-529`, `test_crm_lead.py:310-316`. |
| `action_unarchive` | `1031-1040` | `computeUnarchiveValues` | **Ported** for the decision: only a lead that was inactive is restored, clearing `lost_reason_id` and recomputing probabilities. The writes are out of scope. Odoo case `test_crm_lead_convert.py:138-139`. |
| `action_restore` | `1042-1049` | none | **Out of scope**: after the unarchive it is one assignment, `probability = automated_probability`. |
| `crm.stage.write` (won branch) | `crm_stage.py:70-85` | `computeStageWonUpdates` | **Ported** for the decision: writing `is_won` on stages that still have leads forces `probability`/`automated_probability` 100 when it becomes won, and recomputes probabilities when it stops being won. Gaps: the lead search and the writes. |
| `_check_won_validity` | `257-262` | none | **Out of scope**: model constraint. |

### UTM

| Odoo 20 behavior | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `utm.mixin` fields (`campaign_id`, `medium_id`, `source_id`) | fields `245-247`, mixin `94` | none | **Unknown**: the ported conversion functions neither read nor write them, and no Odoo conversion code path was traced for them. UTM propagation is not ported and no parity is claimed. |

## Verified versus unknown

**Verified** by `packages/addon-crm/tests/convert*.test.ts` (45 tests, within
the package's 209 tests across 14 files): the skip rule; the team choice; the
conversion values (new partner written, existing partner kept without a write,
empty customer clearing, missing stage replaced, existing stage kept); the
customer creation branch (contact under the lead partner, email fallback,
existing partner kept, partner named after the lead); the prepared partner
values (every lead field copied, context user first, `parent_name` only without
a parent, active language only, empty email); the forced/created partner
decision; the round-robin salesman assignment with and without a team; the won
stage choice (next won stage, last won stage, empty); the lost values; the
unarchive decision; and the stage won updates. Expected values are derived
from the Odoo source above and the cited Odoo test cases; no differential run
against a live Odoo is included.

**Unknown**: ORM compute/store/depends wiring and recompute triggers,
multi-record recordsets and batching, context and company-dependent values,
the searches behind `_stage_find` and `_partner_find_from_emails_single`,
`email_normalize`/`email_split`/`parse_contact_from_email`, the `res.lang`
lookup, `res.partner.create` and its `parent_name` parent creation, mail
subscriptions and tracking (including the lost wizard's closing note and the
won/lost subtype), UTM fields (see above), translations, `action_restore`,
access rules, DML and UI endpoints.

## Intentional differences

- Odoo's `False` is `null`, and ids are opaque `bigint` values.
- `computeConvertOpportunityValues` uses optional keys instead of a
  Python dict: an absent `partnerId`/`stageId` means Odoo would not write that
  field.
- `computeCustomerPartnerValues` keeps every base key with `null` values
  (Odoo writes `False`), but omits `parentName` and `lang` when unset exactly
  as Odoo does.
- `computeWonStageWrite` returns a `null` stage for the empty won recordset,
  whose Odoo `.id` is `False`.
- `computeSalesmenAssignment` returns the assignment groups instead of writing
  them; `computePartnerAssignment`, `computeUnarchiveValues` and
  `computeStageWonUpdates` return decisions instead of writing.
- `computeLostWriteValues` models only `lost_reason_id` among the wizard's
  additional values.
