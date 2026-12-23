// Pure consolidation decisions of the PoS MyInvois wizard.
// Source: odoo-old/addons/l10n_my_edi_pos/wizard/myinvois_consolidate_invoice_wizard.py
// The ORM search/create and the record commands stay in the caller.

import { MAX_LINE_COUNT_PER_INVOICE } from '@odoo/addon-l10n-my-edi';

/**
 * The PoS candidate domain of `_get_myinvois_document_vals`
 * (myinvois_consolidate_invoice_wizard.py:43-50): done orders in the period
 * that have no consolidated invoice or only cancelled ones.
 */
export function posConsolidationCandidateDomain(input: {
  readonly dateFrom: string;
  readonly dateTo: string;
}): readonly unknown[] {
  return [
    ['state', '=', 'done'],
    ['date_order', '>=', input.dateFrom],
    ['date_order', '<=', input.dateTo],
    '|',
    ['consolidated_invoice_ids', '=', false],
    ['consolidated_invoice_ids', 'not any', [['myinvois_state', '!=', 'cancelled']]],
  ];
}

/** The extra `filtered_domain` of the wizard (myinvois_consolidate_invoice_wizard.py:50-52). */
export function filterSinglyInvoiced<T extends { readonly isSinglyInvoiced: boolean }>(
  orders: readonly T[],
): T[] {
  return orders.filter((order) => !order.isSinglyInvoiced);
}

/** `ValidationError('Invalid Operation. No order to consolidate.')` (:53-54). */
export function noOrderToConsolidateError(orderCount: number): string | null {
  return orderCount === 0 ? 'Invalid Operation. No order to consolidate.' : null;
}

export interface PosConfigSnapshot {
  readonly companyId: number;
  readonly currencyId: number;
  readonly journalId: number;
}

export interface PosConsolidatedInvoiceValues {
  /** `Command.set(orders.ids)` (:60). */
  readonly posOrderIds: number[];
  readonly companyId: number;
  readonly currencyId: number;
  readonly posConfigId: number;
  readonly journalId: number;
  readonly isConsolidatedInvoice: true;
  /** A PoS consolidated invoice is an 'invoice' for grouping and sequencing (:64). */
  readonly moveType: 'out_invoice';
}

/** Odoo's recordset union: first occurrence order, duplicates dropped. */
function unionIds(lines: readonly (readonly number[])[]): number[] {
  return [...new Set(lines.flat())];
}

/**
 * The document values of the PoS branch (myinvois_consolidate_invoice_wizard.py:55-67):
 * one consolidated invoice per config and per `MAX_LINE_COUNT_PER_INVOICE`
 * lines (100), each carrying the union of its orders and the config's company,
 * currency and journal.
 */
export function posConsolidatedInvoiceBatches(input: {
  readonly linesPerConfig: ReadonlyMap<number, readonly (readonly number[])[]>;
  readonly configs: ReadonlyMap<number, PosConfigSnapshot>;
}): PosConsolidatedInvoiceValues[] {
  const values: PosConsolidatedInvoiceValues[] = [];
  for (const [configId, lines] of input.linesPerConfig) {
    const config = input.configs.get(configId);
    if (!config) {
      throw new Error(`Missing PoS config ${configId}`);
    }
    for (let index = 0; index < lines.length; index += MAX_LINE_COUNT_PER_INVOICE) {
      const batchLines = lines.slice(index, index + MAX_LINE_COUNT_PER_INVOICE);
      values.push({
        posOrderIds: unionIds(batchLines),
        companyId: config.companyId,
        currencyId: config.currencyId,
        posConfigId: configId,
        journalId: config.journalId,
        isConsolidatedInvoice: true,
        moveType: 'out_invoice',
      });
    }
  }
  return values;
}
