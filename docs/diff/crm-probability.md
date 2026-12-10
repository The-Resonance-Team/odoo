# CRM probability and expected revenue

## Scope

Odoo 20 `crm.lead` computes the probability of an opportunity, the
expected/prorated revenue, the recurring plan amounts, the won/lost status and
the dates around them. This slice ports their pure bodies into
`packages/addon-crm`, one root entry point `packages/addon-crm/index.ts` with
`lib/` private. Tests import only that root file. Storage already exists
(`CrmLead`, `CrmLeadScoringFrequency`, `CrmStage`, `CrmRecurringPlan` in
`packages/pkg-db/prisma/models/crm/crm.prisma`); storage is not behavior.

The addon tier order is declared in `.dependency-cruiser.cjs`: `addon-crm`
sits in tier 3 with `addon-account` and `addon-stock`, above
`addon-mail`/`addon-product` (tier 2) and `addon-base`/`addon-uom`
(tier 1).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/crm/models/crm_lead.py` and `crm_stage.py`). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-crm` and unit-tested; it does not
mean the ORM wiring, the frequency table, the cron or the DML around it is
ported.

## Method mapping

### `crm.lead` probability (`crm_lead.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_is_automated_probability` | `501-506` | `computeIsAutomatedProbability` | **Ported**, verified for equal probabilities, values equal at two decimals, a manual override and unset values comparing as zero. Uses `float_compare` at 2 digits through `pkg-currency`'s `compareCurrencyAmounts(0.01)`. |
| `_compute_probabilities` | `508-516` | `computeProbabilityUpdates` | **Ported**, verified for an automated lead aligning both probabilities, a manual lead keeping its probability, an archived lead never being automated, and a lead without a computed probability being untouched. The naive Bayes map is an input. |
| `_pls_get_naive_bayes_probabilities` | `2174-2352` | `computeNaiveBayesProbabilities` | **Ported** as a pure function over lead values and frequency rows, verified for a won stage giving 100, a missing stage giving 0, per-team frequencies, the teamless aggregate fallback, a team with no won/lost counts being skipped, the 50-record tag threshold, Python `str()` value spellings, the ]0, 100[ clamp and tooltip scores. ORM reads (`_pls_get_lead_pls_values`) are inputs. |
| `_pls_get_won_lost_total_count` | `2641-2656` | internal to `computeNaiveBayesProbabilities` | **Ported**, verified through the per-team cases: the first teamless stage carries the lost count and the won count is shared by all stages. |
| `prepare_pls_tooltip_data` | `2799-2870` | none | **Out of scope**: UI formatting (top 3 / low 3 filtering and labels). `computeNaiveBayesProbabilities` returns the raw `(score, field, value)` scores. |
| `_pls_increment_frequencies`, `_pls_prepare_update_frequency_table`, `_pls_update_frequency_table`, `_pls_prepare_frequencies`, `_pls_increment_frequency_dict` | `2356-2360`, `2481-2567`, `2570-2615`, `2660-2712` | none | **Out of scope**: frequency-table preparation and DML. |
| `_cron_update_automated_probabilities`, `_rebuild_pls_frequency_table`, `_update_automated_probabilities` | `2380-2474` | none | **Out of scope**: cron, table rebuild and batch SQL updates. |
| `_pls_get_safe_start_date`, `_pls_get_safe_fields`, `_pls_get_lead_pls_values` | `2618-2639`, `2714-2790` | none | **Out of scope**: config parameters and ORM/SQL reads. Their results are inputs of `computeNaiveBayesProbabilities`. |
| `_compute_won_status` | `562-570` | `computeWonStatus` | **Ported**, verified for won (100 in a won stage), pending (100 outside a won stage, 99.99 in one, active at 0, archived at 50) and lost (archived at 0). |
| `_check_won_validity` | `257-262` | none | **Out of scope**: model constraint. The won-stage write values are ported in `computeStageChange`. |

### `crm.lead` revenue (`crm_lead.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_prorated_revenue` | `518-521` | `computeProratedRevenue` | **Ported**, verified for expected revenue at the probability and Python's half-to-even `round` (0.125 to 0.12, 2.675 to 2.67), with unset values as zero. |
| `_compute_recurring_revenue_monthly` | `523-526` | `computeRecurringRevenueMonthly` | **Ported**, verified for a 12/36-month plan, no plan and zero months dividing by one, and unset revenue. |
| `_compute_recurring_revenue_monthly_prorated` | `528-531` | `computeRecurringRevenueMonthlyProrated` | **Ported**, verified for a probability and unset monthly revenue. |
| `_compute_recurring_revenue_prorated` | `533-536` | `computeRecurringRevenueProrated` | **Ported**, verified for a probability and unset revenue or probability. |

### `crm.lead` dates (`crm_lead.py`, `crm_stage.py`)

The shared date computes (`_compute_date_open`, `_compute_date_last_stage_update`,
`_compute_day_open`, `_compute_day_close`) are owned by
[CRM lead behavior](crm-lead.md) after the wave-8 rebase; this slice keeps that
base implementation and only adds the write/create date decisions below.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `create` (date_closed handling) | `729-737` | `computeCreateDateClosed` | **Ported** for the date only, verified for a won-stage lead closing now, an existing date kept and a pending lead staying open. The rest of create is out of scope. |
| `write` (stage block) | `760-784` | `computeStageChange` | **Ported** for the pure decision, verified for no stage value, no change, a change stamping the date, a won stage forcing active/probability 100, and a stage reset. DML is out of scope. |
| `write` (date_closed) | `786-792` | `computeDateClosedUpdate` | **Ported**, verified for probability 100, an archived lead, a positive probability clearing the date, a non-won stage change clearing it, an explicit probability winning over the stage branch, and no decision. The won-stage split (`797-811`) is out of scope. |
| `_convert_opportunity_data` (`date_conversion`) | `1814-1828` | none | **Out of scope**: it builds write values; `date_conversion` is only `now` in a DML write. |
| `date_deadline` | field `164` | none | Schema only: a plain stored Date field with no compute. |
| `crm.stage.write` (won branch) | `crm_stage.py:70-85` | `computeStageChange.wonValues` | **Ported** as the forced values; the recompute of unwon stages and the DML are out of scope. |

## Verified versus unknown

**Verified** by `packages/addon-crm/tests/` (39 tests in this slice: 9
probability, 10 scoring, 8 revenue and 12 stage/date-closed cases inside
`tests/dates.test.ts`, within the package's 164 tests across 11 files): the
listed pure cases for probability assignment and won status, the naive Bayes
scoring (per-team, teamless fallback, won/missing stage, tag threshold,
Python value spellings, clamp, tooltip, division by zero), the four revenue
computes and the write/create date decisions. Expected values are derived from the Odoo
source above (Odoo's own ORM cases live in
`odoo-old/addons/crm/tests/test_crm_pls.py`); no differential run against a
live Odoo is included in this slice.

**Unknown**: ORM compute/store/depends wiring and recompute triggers,
multi-record recordsets, context and company-dependent values, the PLS
frequency-table build and increment, batch SQL updates, tooltip formatting,
forecast/statistics reports, UTM-based grouping, access rules, DML and UI
endpoints.

## Intentional differences

- Odoo's `False` is `null`, and ids are opaque `bigint` values.
- `computeNaiveBayesProbabilities` reproduces Python's `str()` for boolean
  and null lead values (`False`, `True`, `None`) so frequency lookups match
  Odoo's table. Float values would print differently (`1.0` versus `1`); the
  expected values are integer ids, selection strings and booleans.
- Python's built-in `round` is reproduced exactly (half to even on the exact
  binary value) instead of Odoo's epsilon-corrected `float_round`, because
  `_compute_prorated_revenue` calls `round`; `2.675` rounds to `2.67`.
- The tooltip returns the raw scores; the top 3 / low 3 filtering and labels
  are not ported.
- A lead whose team has no won or lost counts gets no probability entry, as in
  Odoo's `continue`. A zero score total throws `division by zero`, matching
  Python's `ZeroDivisionError`.
- For an empty lead list the function returns `{ probabilities: empty }`;
  Odoo's early return is a bare dict inconsistent with its usual tuple.
- `team_id` `0` means no team (Odoo's `team_id or 0`).
- `computeDateClosedUpdate` returns `undefined` for "leave the date unchanged"
  where Odoo simply keeps the previous value in `vals`.
