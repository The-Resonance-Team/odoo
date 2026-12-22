// Pure port of the SInvoice reversal decisions of Odoo 20.
// Source: odoo-old/addons/l10n_vn_edi_viettel/wizard/account_move_reversal.py
//   _prepare_default_reversal      :27-38
//   _modify_default_reverse_values :40-51
//   reverse_moves                  :53-78
// (Odoo 20 @ 67611077d3ee).
// The transient wizard, the API session and the ORM writes stay in the caller.

/** The adjustment type selection shared by the move and the reversal wizard. */
export const ADJUSTMENT_TYPES = [
  { value: '1', label: 'Money adjustment' },
  { value: '2', label: 'Information adjustment' },
] as const;

export interface ReversalValues {
  readonly l10n_vn_edi_agreement_document_name?: string;
  readonly l10n_vn_edi_agreement_document_date?: Date;
  readonly l10n_vn_edi_adjustment_type?: string;
  readonly l10n_vn_edi_replacement_origin_id?: number;
}

/**
 * _prepare_default_reversal (account_move_reversal.py:27-38): when the
 * original was sent, the credit note carries the agreement name (default
 * 'NA'), its date (default now) and the adjustment type.
 */
export function prepareDefaultReversalValues(input: {
  readonly isSent: boolean;
  readonly agreementName: string | null;
  readonly agreementDate: Date | null;
  readonly adjustmentType: string;
  readonly now: Date;
}): ReversalValues {
  if (!input.isSent) {
    return {};
  }
  return {
    l10n_vn_edi_agreement_document_name: input.agreementName || 'NA',
    l10n_vn_edi_agreement_document_date: input.agreementDate ?? input.now,
    l10n_vn_edi_adjustment_type: input.adjustmentType,
  };
}

/**
 * _modify_default_reverse_values (account_move_reversal.py:40-51): a
 * replacement invoice carries the same agreement values and points back at
 * the invoice it replaces. Odoo skips unsent/ready originals.
 */
export function prepareModifyValues(input: {
  readonly originState: string | false | null;
  readonly agreementName: string | null;
  readonly agreementDate: Date | null;
  readonly adjustmentType: string;
  readonly originId: number;
  readonly now: Date;
}): ReversalValues {
  if (
    input.originState === false ||
    input.originState === null ||
    input.originState === 'ready_to_send'
  ) {
    return {};
  }
  return {
    l10n_vn_edi_agreement_document_name: input.agreementName || 'NA',
    l10n_vn_edi_agreement_document_date: input.agreementDate ?? input.now,
    l10n_vn_edi_adjustment_type: input.adjustmentType,
    l10n_vn_edi_replacement_origin_id: input.originId,
  };
}

/** reverse_moves (account_move_reversal.py:55-60): only C symbols need approval. */
export function requiresTaxApproval(symbolName: string | null): boolean {
  return Boolean(symbolName?.startsWith('C'));
}

/**
 * reverse_moves (account_move_reversal.py:61-71): a lookup result whose
 * exchangeStatus is not INVOICE_HAS_CODE_APPROVED blocks the adjustment.
 * No result (nothing found) is not checked, exactly like Odoo.
 */
export function taxApprovalError(input: {
  readonly moveName: string;
  readonly hasResult: boolean;
  readonly exchangeStatus?: string;
}): string | null {
  if (!input.hasResult || input.exchangeStatus === 'INVOICE_HAS_CODE_APPROVED') {
    return null;
  }
  return (
    `You cannot adjust/replace invoice ${input.moveName}, it has not been approved by the tax authorities.\n` +
    'Please cancel/reverse it and create a new invoice instead.'
  );
}

/** reverse_moves (account_move_reversal.py:73-77): the original's new state. */
export function reversalInvoiceState(isModify: boolean): 'replaced' | 'adjusted' {
  return isModify ? 'replaced' : 'adjusted';
}
