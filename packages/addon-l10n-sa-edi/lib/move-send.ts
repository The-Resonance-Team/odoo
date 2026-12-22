// Pure ZATCA send-hook decisions.
// Source: odoo-old/addons/l10n_sa_edi/models/account_move_send.py
//   _is_sa_edi_testing_applicable    :32-34
//   _is_sa_edi_production_applicable :36-37
//   _get_all_extra_edis             :39-44
//   _call_web_service_before_invoice_pdf_render :46-56
// Applicability itself is in lib/submission.ts, next to the phase-2 check.

export const SA_EDI = 'sa_edi';
export const SA_EDI_TEST = 'sa_edi_test';

/** `_get_all_extra_edis` labels (account_move_send.py:42-43). */
export const EXTRA_EDI_LABELS = {
  [SA_EDI]: 'To ZATCA',
  [SA_EDI_TEST]: 'To ZATCA (Testing)',
} as const;

export interface ExtraEdiDescriptor {
  readonly key: typeof SA_EDI | typeof SA_EDI_TEST;
  readonly label: string;
  readonly applicability: 'production' | 'testing';
}

/** The two extra EDIS registered for ZATCA (account_move_send.py:39-44). */
export function zatcaExtraEdis(): readonly ExtraEdiDescriptor[] {
  return [
    { key: SA_EDI, label: EXTRA_EDI_LABELS[SA_EDI], applicability: 'production' },
    { key: SA_EDI_TEST, label: EXTRA_EDI_LABELS[SA_EDI_TEST], applicability: 'testing' },
  ];
}

/** Whether a sending settings selection contains one of the ZATCA EDIs (account_move_send.py:50). */
export function hasSaEdi(extraEdis: readonly string[]): boolean {
  return extraEdis.includes(SA_EDI) || extraEdis.includes(SA_EDI_TEST);
}

/**
 * _call_web_service_before_invoice_pdf_render (account_move_send.py:46-56):
 * the ZATCA post runs for a selected ZATCA EDI unless another transaction holds
 * the company lock (the lock check is the caller's).
 */
export function shouldPostZatca(input: {
  readonly extraEdis: readonly string[];
  readonly lockAcquired: boolean;
}): boolean {
  return hasSaEdi(input.extraEdis) && input.lockAcquired;
}

/** _l10n_sa_get_resource_field_mapping (l10n_sa_edi_document.py:53-56). */
export const RESOURCE_FIELD_MAPPING = { 'account.move': 'account_move_id' } as const;
