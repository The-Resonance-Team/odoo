# CRM read service

## Scope

`apps/api/src/crm-lead-read` reads one CRM lead aggregate through Prisma and
normalizes it with the pure ports of `@odoo/addon-crm`. It is a read-only
internal service: no write, no route, no `AppModule` registration. Odoo
references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/crm/models/crm_lead.py`).

The aggregate is the lead header, its `crm.stage` (translated name, sequence,
fold, is-won) and its `crm.team` (translated name, active), plus the
probability fields and the expected revenue. Integration evidence:
`apps/api/test/crm-lead-read/` on a disposable PostgreSQL 19 with the full
migration replay.

## Method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `crm.lead._compute_is_automated_probability` | `501-506` | `computeIsAutomatedProbability` | **Applied** over the stored `probability` and `automated_probability` (NULL reads as Odoo's Float default 0). Test: equal values are automated, differing values are manual. |
| `crm.lead._compute_won_status` | `562-570` | `computeWonStatus` | **Applied** with the lead `active` (NULL reads as true), the stored `probability` and the read stage's `is_won` (false without a stage). Test: 40 in a non-won stage is pending. The stored `won_status` is exposed next to it. |
| `crm.lead._compute_prorated_revenue` | `518-521` | `computeProratedRevenue` | **Applied** over the stored `expected_revenue` (exact DECIMAL text in the result) and `probability`. Test: 250.5 at 40% reads 100.2; unset revenue reads 0. The stored `prorated_revenue` is exposed next to it. |
| `crm.lead._compute_probabilities` | `508-516` | `computeProbabilityUpdates` | **Not applied**: the naive Bayes probability needs the scoring frequency table (`_pls_get_naive_bayes_probabilities`, `2174-2352`), which is not built by this read. The stored `probability` and `automated_probability` are exposed. Unknown: the automated probability of real data. |
| `crm.lead._compute_team_id`, `_compute_stage_id` | `286-300`, `339-343` | `computeTeamId`, `computeStageId` | **Not applied**: the read returns the stored `stage_id` and `team_id` relations; the assignment computes belong to the write path. |
| Recurring revenue computes | `523-536` | `computeRecurringRevenueMonthly`, `computeRecurringRevenueMonthlyProrated`, `computeRecurringRevenueProrated` | **Not read**: the ticket asks for expected revenue only; the recurring columns and plan are not in the aggregate. |
| Other `crm.lead` computes | probability and revenue neighbours | see [CRM lead behavior](crm-lead.md) and [CRM probability](crm-probability.md) | **Out of scope** for this read: dates, name/contact/partner fields, phone and email quality, assignment, UTM and chatter. |

## Intentional differences

- Translated stage and team names resolve with the read services'
  deterministic fallback (requested language, en_US, then the first sorted
  string), not Odoo's ORM language negotiation.
- Stored selections and monetary values cross the seam next to the computed
  ones (`storedWonStatus`, `storedProratedRevenue`) so a caller can compare
  without a second read. Exact `DECIMAL` columns are text; the computes take
  JS numbers, like Odoo's float domain.
- A NULL boolean or float column reads as the Odoo default (true / false / 0);
  the rewrite stores defaults as NULL.
- Ids are `bigint` and many2one `False` values are `null`.
- Company record rules and multi-company visibility are not modelled: the
  service reads by id and the caller is trusted internal code.

## Verified versus unknown

**Verified** by `apps/api/test/crm-lead-read/crm-lead-read.integration.ts`
(5 tests) on PostgreSQL 19 with the full migration replay: a lead with a
stage and team reads the translated names, the stage flags, the automated
probability flag (equal values), the pending won status and the prorated
revenue from the stored expected revenue; a lead without a team reads a null
team, a manual probability and zero prorated revenue for unset revenue; the
requested language resolves the translated stage and team names; a missing id
reads `null`; a malformed id fails with `invalid_request` before any query.

**Unknown**: the naive Bayes probability and its frequency table; ORM
compute/store/depends wiring and recompute triggers; access rules and record
rules; the exact translation fallback of the ORM; the recurring revenue
aggregate; values that depend on a live Odoo environment. No differential run
against a running Odoo is included in this slice.