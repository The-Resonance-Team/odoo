// Port of the ETA extra EDI descriptors and the demo/production split.
//
// Source: odoo-old/addons/l10n_eg_edi_eta/models/account_move_send.py:8-27,44-56.

import type { EtaApiMode } from './document';

export interface EtaExtraEdi {
  readonly key: string;
  readonly label: string;
  readonly mode: EtaApiMode;
  readonly help: string;
}

/** `_get_all_extra_edis` (account_move_send.py:8-27): one checkbox per API mode. */
export const ETA_EXTRA_EDIS: readonly EtaExtraEdi[] = [
  {
    key: 'eg_eta_edi_demo',
    label: 'To ETA (Demo)',
    mode: 'demo',
    help: 'Simulate sending e-invoice to ETA.',
  },
  {
    key: 'eg_eta_edi_test',
    label: 'To ETA (Pre-production)',
    mode: 'preproduction',
    help: 'Send the e-invoice to Egyptian EDI (ETA) Pre-production environment',
  },
  {
    key: 'eg_eta_edi',
    label: 'To ETA',
    mode: 'production',
    help: 'Send the e-invoice to Egyptian EDI (ETA) Production environment',
  },
];

const ETA_EXTRA_EDI_BY_KEY: ReadonlyMap<string, EtaExtraEdi> = new Map(
  ETA_EXTRA_EDIS.map((edi) => [edi.key, edi]),
);

/** The API mode of an extra EDI key, or null for a key this addon does not own. */
export function etaExtraEdiMode(key: string): EtaApiMode | null {
  return ETA_EXTRA_EDI_BY_KEY.get(key)?.mode ?? null;
}

export interface EtaSendSplit {
  /** Moves sent through the real ETA client (preproduction or production). */
  readonly etaMoves: readonly number[];
  /** Moves simulated locally in demo mode. */
  readonly demoMoves: readonly number[];
}

/**
 * `_call_web_service_before_invoice_pdf_render` split (account_move_send.py:44-56):
 * a demo checkbox wins over the real ones on the same invoice; ids keep
 * their input order.
 */
export function splitEtaMoves(
  invoices: readonly { readonly id: number; readonly extraEdis: readonly string[] }[],
): EtaSendSplit {
  const etaMoves: number[] = [];
  const demoMoves: number[] = [];
  for (const invoice of invoices) {
    if (invoice.extraEdis.includes('eg_eta_edi_demo')) demoMoves.push(invoice.id);
    else if (
      invoice.extraEdis.includes('eg_eta_edi_test') ||
      invoice.extraEdis.includes('eg_eta_edi')
    ) {
      etaMoves.push(invoice.id);
    }
  }
  return { etaMoves, demoMoves };
}
