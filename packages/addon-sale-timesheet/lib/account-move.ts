// Pure ports of the sale_timesheet invoice decisions.
// Source: odoo-old/addons/sale_timesheet/models/ (pinned 67611077d3ee)
//   account_move.py
//     _compute_timesheet_total_duration :17-32
//     _compute_timesheet_count          :34-44
//     action_post                       :66-75
//     _domain_services_analytic_line    :77-79
//     _analytic_line_domain_get_invoiced_lines :81-91
//   account_move_line.py unlink        :8-38
//   account_move_reversal.py reverse_moves :8-25
//   account_move_send.py _get_placeholder_mail_template_dynamic_attachments_data :9-17
// The ORM, searches, read groups and writes stay with the caller.

import { computeQuantity, type UnitOfMeasure } from '@odoo/addon-uom';

import { and, type Domain } from './domain';
import { pythonRound } from './numeric';

/** `_compute_timesheet_count` (account_move.py:34-44): timesheets per invoice. */
export function computeMoveTimesheetCounts(
  timesheetReinvoiceMoveIds: readonly bigint[],
): ReadonlyMap<bigint, number> {
  const counts = new Map<bigint, number>();
  for (const moveId of timesheetReinvoiceMoveIds) {
    counts.set(moveId, (counts.get(moveId) ?? 0) + 1);
  }
  return counts;
}

/** `_compute_timesheet_total_duration` (account_move.py:17-32). */
export function computeMoveTimesheetTotalDuration(values: {
  readonly unitAmountSum: number;
  readonly projectTimeUom: UnitOfMeasure;
  readonly encodeUom: UnitOfMeasure;
  readonly digits: number;
}): number {
  const totalTime = computeQuantity(values.projectTimeUom, values.unitAmountSum, values.encodeUom, {
    digits: values.digits,
    roundingMethod: 'HALF-UP',
  });
  return pythonRound(totalTime);
}

/** `_domain_services_analytic_line` (account_move.py:77-79): only non-timesheet services. */
export function getServicesAnalyticLineDomain(baseDomain: Domain): Domain {
  return and(baseDomain, [['project_id', '=', false]]);
}

/** `_analytic_line_domain_get_invoiced_lines` (account_move.py:81-91): period bounds. */
export function getInvoicedLinesDomain(values: {
  readonly baseDomain: Domain;
  readonly startDate: string | null;
  readonly endDate: string | null;
}): Domain {
  const periods: Domain[] = [];
  if (values.startDate !== null) periods.push([['date', '>=', values.startDate]]);
  if (values.endDate !== null) periods.push([['date', '<=', values.endDate]]);
  return and(values.baseDomain, ...periods);
}

export interface TimesheetMoveRef {
  readonly id: bigint;
  readonly reinvoiceMoveId: bigint | null;
  readonly soLineId: bigint | null;
  readonly hasProject: boolean;
}

/**
 * `action_post` (account_move.py:66-75): posting a credit note from a reversed
 * invoice releases the timesheets of the reversed invoice that belong to the
 * credit note sale lines.
 */
export function getCreditNoteTimesheetsToClear(values: {
  readonly creditNoteReversedEntryIds: readonly bigint[];
  readonly creditNoteSaleLineIds: readonly bigint[];
  readonly timesheets: readonly TimesheetMoveRef[];
}): bigint[] {
  return values.timesheets
    .filter(
      (timesheet) =>
        timesheet.hasProject &&
        timesheet.reinvoiceMoveId !== null &&
        values.creditNoteReversedEntryIds.includes(timesheet.reinvoiceMoveId) &&
        timesheet.soLineId !== null &&
        values.creditNoteSaleLineIds.includes(timesheet.soLineId),
    )
    .map((timesheet) => timesheet.id);
}

/**
 * `account.move.line.unlink` (account_move_line.py:8-38): deleting a draft
 * invoice line clears the timesheets whose sale line it carries.
 */
export function planInvoiceLineUnlinkTimesheets(values: {
  readonly moveLineRows: readonly {
    readonly moveId: bigint;
    readonly saleLineIds: readonly bigint[];
  }[];
  readonly timesheetRows: readonly {
    readonly reinvoiceMoveId: bigint;
    readonly soLineId: bigint | null;
    readonly timesheetIds: readonly bigint[];
  }[];
}): bigint[] {
  const saleLineIdsPerMove = new Map<bigint, Set<bigint>>();
  for (const row of values.moveLineRows) {
    const set = saleLineIdsPerMove.get(row.moveId) ?? new Set<bigint>();
    for (const saleLineId of row.saleLineIds) set.add(saleLineId);
    saleLineIdsPerMove.set(row.moveId, set);
  }
  const timesheetIds: bigint[] = [];
  for (const row of values.timesheetRows) {
    if (row.soLineId !== null && saleLineIdsPerMove.get(row.reinvoiceMoveId)?.has(row.soLineId)) {
      timesheetIds.push(...row.timesheetIds);
    }
  }
  return timesheetIds;
}

export interface TimesheetRelink {
  readonly timesheetId: bigint;
  readonly moveId: bigint;
}

/**
 * `account.move.reversal.reverse_moves` (account_move_reversal.py:8-25): when
 * the reversal modifies the invoices, the timesheets are relinked to the new
 * invoice carrying their sale line.
 */
export function planReversalTimesheetRelink(values: {
  readonly isModify: boolean;
  readonly invoiceMoveIds: readonly bigint[];
  readonly timesheets: readonly {
    readonly id: bigint;
    readonly soLineId: bigint | null;
    readonly reinvoiceMoveId: bigint | null;
  }[];
  readonly newInvoiceLines: readonly {
    readonly moveId: bigint;
    readonly saleLineIds: readonly bigint[];
  }[];
}): TimesheetRelink[] {
  if (!values.isModify) return [];
  const movePerSaleLine = new Map<bigint, bigint>();
  for (const line of values.newInvoiceLines) {
    for (const saleLineId of line.saleLineIds) {
      if (!movePerSaleLine.has(saleLineId)) movePerSaleLine.set(saleLineId, line.moveId);
    }
  }
  const result: TimesheetRelink[] = [];
  for (const timesheet of values.timesheets) {
    if (
      timesheet.reinvoiceMoveId === null ||
      !values.invoiceMoveIds.includes(timesheet.reinvoiceMoveId)
    ) {
      continue;
    }
    if (timesheet.soLineId === null) continue;
    const moveId = movePerSaleLine.get(timesheet.soLineId);
    if (moveId !== undefined) {
      result.push({ timesheetId: timesheet.id, moveId });
    }
  }
  return result;
}

/**
 * `account.move.send._get_placeholder_mail_template_dynamic_attachments_data`
 * (account_move_send.py:9-17): drop the timesheet report placeholder when the
 * invoice has no timesheets.
 */
export function filterDynamicAttachmentPlaceholders<
  T extends { readonly dynamic_report?: string },
>(values: {
  readonly placeholders: readonly T[];
  readonly timesheetReportName: string;
  readonly hasTimesheets: boolean;
}): T[] {
  return values.placeholders.filter(
    (placeholder) =>
      placeholder.dynamic_report !== values.timesheetReportName || values.hasTimesheets,
  );
}
