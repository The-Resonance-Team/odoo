# MRP read service

## Scope

`apps/api/src/mrp-production-read` reads one `mrp.production` aggregate through
Prisma and normalizes it with the pure ports of `@odoo/addon-mrp`. It is a
read-only internal service: no write, no route, no `AppModule` registration.
Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`.

The aggregate is the production header, its `mrp.bom` (lines and operations),
its components (`move_raw_ids`, scrap excluded like the Odoo domain) and its
work orders (`workorder_ids`). Finished moves feed the state and deadline
computes. Integration evidence: `apps/api/test/mrp-production-read/` on a
disposable PostgreSQL 19 with the full migration replay.

## Method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `mrp.production._compute_state` | `mrp_production.py:607-633` | `computeProductionState` | **Applied**. Raw/finished move states and `picked`, workorder states and the stored state are read; the state writes are not ported. Test: workorder progress turns a confirmed production into progress. |
| `mrp.production._compute_product_qty` | `478-485` | `computeProductQty` | **Applied**. A persisted record is its own origin, so only the no-BoM branch changes the stored quantity. |
| `mrp.production._compute_date_deadline` | `497-501` | `computeDateDeadline` | **Applied** over the finished moves' deadlines. Test: the finished move deadline is returned. |
| `mrp.production._compute_date_finished`, `_calculate_expected_finished_date`, `_should_postpone_date_finished` | `819-849, 1559-1561` | `computeDateFinished`, `calculateExpectedFinishedDate` | **Applied**. `mrp.workcenter._get_first_available_slot` is an optional input resolver (resource calendar not ported); without it the duration fallback is used, like Odoo when no slot resolves. Test: BoM delay 0 with one 30-minute workorder finishes at start + 30 minutes; no workorder uses the 60-minute default. |
| `mrp.production._compute_components_availability` | `412-441` | `computeComponentsAvailability` | **Not applied**. Its inputs `stock.move.forecast_availability` and `forecast_expected_date` are non-stored stock computes that are not ported; the read exposes the component moves instead. Unknown: the availability state of real data. |
| `mrp.bom._compute_component_count` | `mrp_bom.py:108-114` | `computeComponentCount` | **Applied** to the production's BoM. |
| `mrp.bom._compute_operation_count` | `mrp_bom.py:349-353` | `computeOperationCount` | **Applied** to the production's BoM. |
| `mrp.routing.workcenter._compute_time_cycle` | `mrp_routing.py:76-121` | `computeTimeCycle` | **Partially applied**. The manual branch is exact; the historical-workorder average is not read, so a computed time mode resolves to its manual duration, Odoo's fallback when there is no done workorder. Unknown when history exists. |
| `mrp.workorder.get_duration`, `_intervals_duration` | `mrp_workorder.py:989-1015` | `getDuration` | **Applied** over the workorder time entries (loss type through `loss_id.loss_type`, the productivity's own workcenter calendar flag). The resource-calendar working-hours conversion of `mrp.workcenter.productivity.loss._convert_to_duration` is a caller seam (`workingHours` input); without it a calendar-based non-productive loss throws, as the port documents. Test: adjacent productive spans merge to 20 minutes plus 5 performance minutes. |
| `mrp.workorder._compute_duration` | `331-338` | `computeDuration` | **Applied**. Test: 25 real minutes on 1 unit with 30 expected gives unit 25 and deviation 16 (Integer truncation). |
| `mrp.workorder._compute_progress` | `408-415` | `computeProgress` | **Applied**. Test: 25/30. |
| `mrp.workorder._compute_remaining_time` | `295-300` | `computeRemainingTime` | **Applied**. Test: 5 minutes left. |
| `mrp.workorder._compute_state` | `163-176` | `computeWorkorderState` | **Not applied**. `qty_ready` and `qty_remaining` are unported computes; the stored state is exposed as `storedState`. Unknown: the computed workorder state of real data. |
| `mrp.workorder._get_duration_expected` | `896-916` | `computeDurationExpected` | **Not applied**. `qty_to_produce` and the operation time cycle's history are unported inputs; the stored `duration_expected` is exposed. |
| `mrp.bom.explode` | `mrp_bom.py:455-529` | `explodeBom` | **Not applied**. The read returns the production's BoM lines and raw moves; it does not explode the BoM at the production quantity. |

## Intentional differences

- Stored selections cross the seam next to the computed ones (`storedState`,
  `storedProductQty`, `storedDuration`) so a caller can compare without a
  second read.
- Exact `DECIMAL` columns are text in the result (`productQty`,
  `durationExpected`) and JS numbers in the computes, like Odoo's float domain.
- A NULL boolean or float column reads as the Odoo default (false / 0.0); the
  rewrite stores defaults as NULL.
- Company record rules and multi-company visibility are not modelled: the
  service reads by id and the caller is trusted internal code.

## Verified versus unknown

**Verified** by `apps/api/test/mrp-production-read/mrp-production-read.integration.ts`
(4 tests) on PostgreSQL 19 with the full migration replay: a confirmed
production with one component move, one finished move carrying a deadline and
one workorder reads state `progress`, the deadline, the finished-date fallback,
the BoM counts and the normalized workorder duration/progress/remaining time; a
draft production without workorders reads `draft`, an empty workorder list and
the 60-minute finished fallback; a missing id reads `null`; a malformed id
fails with `invalid_request` before any query.

**Unknown**: the unapplied computes above; company and access rules; values
that depend on a live Odoo environment (context, record rules, translated
labels). No differential run against a running Odoo is included in this slice.
