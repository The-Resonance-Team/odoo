// Plain-value shapes shared by the Veri*Factu modules. Odoo passes ORM recordsets and
// frozendicts around; the port replaces them with string ids and plain objects so the
// behavior stays database-free (packages/README.md, deep modules).

/** `document_type` selection of `l10n_es_edi_verifactu.document` (verifactu_document.py:126-132). */
export type VerifactuDocumentType = 'submission' | 'cancellation';

/** `state` selection of `l10n_es_edi_verifactu.document` (verifactu_document.py:160-178). */
export type VerifactuDocumentState = 'invalid' | 'rejected' | 'registered_with_errors' | 'accepted';

/** `l10n_es_edi_verifactu_state` of `account.move`: document states plus `cancelled` (account_move.py:20-30). */
export type VerifactuMoveState = VerifactuDocumentState | 'cancelled';

/** The four rendering branches of `_l10n_es_edi_verifactu_get_record_values` (account_move.py:193-206). */
export type VerifactuMoveType =
  | 'invoice'
  | 'reversal_for_substitution'
  | 'correction_substitution'
  | 'correction_incremental';

/** `res.partner._l10n_es_edi_verifactu_get_values()` (res_partner.py:7-10), l10n_es ID fields plus the name. */
export interface PartnerIdValues {
  NombreRazon?: string;
  NIF?: string;
  IDOtro?: {
    /** Only set for non-EU partners (l10n_es ID priority); EU VAT ids omit it. */
    CodigoPais?: string;
    IDType: string;
    ID: string;
  };
}

/** The subset of identifiers `_extract_record_identifiers` returns (verifactu_document.py:227-257). */
export interface RecordIdentifier {
  FechaHoraHusoGenRegistro?: string;
  Huella?: string;
  IDEmisorFactura?: string;
  NumSerieFactura?: string;
  FechaExpedicionFactura?: string;
  TipoFactura?: string;
  CuotaTotal?: string;
  ImporteTotal?: string;
  FechaOperacion?: string | null;
}

/**
 * The grouping key of `_l10n_es_edi_verifactu_get_tax_details_functions`
 * (account_tax.py:67-84). `recargoTaxes` stands in for Odoo's `account.tax` recordset
 * with the recargo tax ids.
 */
export interface TaxGroupingKey {
  amount: number;
  recargoTaxes: string[];
  l10nEsBienInversion?: boolean;
  l10nEsExemptReason?: string | null;
  l10nEsType: string;
  l10nEsApplicability?: string | null;
  claveRegimen?: string | null;
}

/** One aggregated grouping key with its rounded amounts (`_aggregate_base_lines_aggregated_values`, account_tax.py:2720-2766). */
export interface TaxDetail {
  key: TaxGroupingKey;
  baseAmount: number;
  taxAmount: number;
}

/** `_get_tax_details`'s return value (verifactu_document.py:271-299) with plain values. */
export interface TaxDetails {
  baseAmount: number;
  taxAmount: number;
  details: TaxDetail[];
  detailsPerRecord: TaxDetail[][];
}

/** The fields of one RegistroAlta/RegistroAnulacion the port reads. */
export interface VerifactuRecordDict {
  IDFactura: Record<string, string>;
  Encadenamiento?: {
    PrimerRegistro?: string;
    RegistroAnterior?: Record<string, string | undefined>;
  };
  Huella?: string;
  FechaHoraHusoGenRegistro?: string;
  TipoFactura?: string;
  CuotaTotal?: string;
  ImporteTotal?: string;
  FechaOperacion?: string | null;
  [key: string]: unknown;
}

/** A JSON Veri*Factu record document, e.g. `{"RegistroAlta": {...}}`. */
export interface DocumentDict {
  RegistroAlta?: VerifactuRecordDict;
  RegistroAnulacion?: VerifactuRecordDict;
}
