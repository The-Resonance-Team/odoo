// Partner/company helpers of the Veri*Factu integration.
import type { PartnerIdValues } from './types';

/**
 * `res.partner._l10n_es_edi_verifactu_get_values` (res_partner.py:7-10): the shared Spanish
 * EDI ID info plus `NombreRazon` truncated to 120 characters. The ID-type priority matrix
 * (`_l10n_es_edi_get_partner_info`) belongs to l10n_es and is the caller's; it supplies
 * either a NIF or an IDOtro.
 */
export function verifactuPartnerValues(
  idValues: Pick<PartnerIdValues, 'NIF' | 'IDOtro'>,
  name: string | null | undefined,
): PartnerIdValues {
  return {
    ...idValues,
    NombreRazon: (name ?? '').slice(0, 120),
  };
}

/** The `NIFType` length check used by `_check_record_values` (verifactu_document.py:352-355): exactly 9 characters. */
export function isNifLengthValid(nif: string | null | undefined): boolean {
  return typeof nif === 'string' && nif.length === 9;
}

/** Fiscal-country check used by the send-button and constraint decisions (account_move.py:263-273, account_move_send.py:125-137). */
export function isSpanishFiscalCountry(code: string | null | undefined): boolean {
  return code === 'ES';
}
