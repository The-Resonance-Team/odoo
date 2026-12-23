// Visibility computes of Odoo 20's l10n_ro_edi_stock.
// Source: odoo-old/addons/l10n_ro_edi_stock/models/stock_picking.py
//   _compute_l10n_ro_edi_stock_enable          :370-377
//   _compute_l10n_ro_edi_stock_enable_send     :379-387
//   _compute_l10n_ro_edi_stock_enable_fetch    :389-392
//   _compute_l10n_ro_edi_stock_enable_amend    :394-403
//   _compute_l10n_ro_edi_stock_fields_readonly :405-411
// and models/stock_picking_batch.py :135-138, :140-146, :148-151, :153-159,
// :161-167. The stored fields are the caller's; these are the decisions.
//
// The picking amend compute groups enable around both states; the batch one
// does not (Python and/or precedence), so a batch that is not enabled can
// still amend when its last document was validated. Both are preserved.

export interface PickingEnableInput {
  readonly batchId?: number | false | null;
  readonly pickingTypeCode: string;
  readonly companyCountryCode?: string | false | null;
}

/**
 * _compute_l10n_ro_edi_stock_enable (stock_picking.py:370-377): a picking not
 * in a batch, not internal, in a Romanian company. Note this uses the company
 * country, not the fiscal country.
 */
export function computePickingEnable(input: PickingEnableInput): boolean {
  return (
    !input.batchId && input.pickingTypeCode !== 'internal' && input.companyCountryCode === 'RO'
  );
}

export interface BatchEnableInput {
  readonly companyFiscalCountryCode?: string | false | null;
}

/** _compute_l10n_ro_edi_stock_enable (batch.py:135-138): Romanian fiscal country. */
export function computeBatchEnable(input: BatchEnableInput): boolean {
  return input.companyFiscalCountryCode === 'RO';
}

/** Odoo's `state in (False, 'stock_sending_failed')`, exact for every string. */
function isUnsetOrFailed(stockState?: string | false | null): boolean {
  return (
    stockState === undefined ||
    stockState === null ||
    stockState === false ||
    stockState === 'stock_sending_failed'
  );
}

export interface EnableSendInput {
  readonly enable: boolean;
  readonly state?: string | false | null;
  readonly stockState?: string | false | null;
  readonly hasValidatedDocument: boolean;
}

/**
 * _compute_l10n_ro_edi_stock_enable_send (stock_picking.py:379-387): a ready
 * or done picking with no validated document yet.
 */
export function computePickingEnableSend(input: EnableSendInput): boolean {
  return (
    input.enable &&
    (input.state === 'assigned' || input.state === 'done') &&
    isUnsetOrFailed(input.stockState) &&
    !input.hasValidatedDocument
  );
}

/**
 * _compute_l10n_ro_edi_stock_enable_send (batch.py:140-146): any non-draft
 * batch with no validated document yet.
 */
export function computeBatchEnableSend(input: EnableSendInput): boolean {
  return (
    input.enable &&
    input.state !== 'draft' &&
    isUnsetOrFailed(input.stockState) &&
    !input.hasValidatedDocument
  );
}

export interface EnableFetchInput {
  readonly enable: boolean;
  readonly stockState?: string | false | null;
}

/**
 * _compute_l10n_ro_edi_stock_enable_fetch (stock_picking.py:389-392,
 * batch.py:148-151): fetch while the current document waits at ANAF.
 */
export function computeEnableFetch(input: EnableFetchInput): boolean {
  return input.enable && input.stockState === 'stock_sent';
}

export interface EnableAmendInput {
  readonly enable: boolean;
  readonly stockState?: string | false | null;
  readonly hasValidatedDocument: boolean;
}

/**
 * _compute_l10n_ro_edi_stock_enable_amend (stock_picking.py:394-403): amend a
 * validated document, or a failed one that has a validated predecessor.
 */
export function computePickingEnableAmend(input: EnableAmendInput): boolean {
  return (
    input.enable &&
    (input.stockState === 'stock_validated' ||
      (input.stockState === 'stock_sending_failed' && input.hasValidatedDocument))
  );
}

/**
 * _compute_l10n_ro_edi_stock_enable_amend (batch.py:153-159): same states, but
 * Odoo's missing parentheses put the second branch outside the enable check.
 */
export function computeBatchEnableAmend(input: EnableAmendInput): boolean {
  return (
    (input.enable && input.stockState === 'stock_validated') ||
    (input.stockState === 'stock_sending_failed' && input.hasValidatedDocument)
  );
}

/**
 * _compute_l10n_ro_edi_stock_fields_readonly (stock_picking.py:405-411,
 * batch.py:161-167): the form is read-only while the document is at ANAF.
 */
export function computeFieldsReadonly(stockState?: string | false | null): boolean {
  return stockState === 'stock_sent';
}
