// Export readiness checks for a Facturae document.
//
// Source: odoo-old/addons/l10n_es_edi_facturae (Odoo 20 @ 67611077d3ee):
// models/account_move.py:173-181, models/res_partner.py:78-88 and
// models/res_company.py:11-35. Odoo returns a dict for the actionable-errors
// widget; the ORM action dicts it builds are reduced here to their pure parts
// (window action name and record ids, or the fixed settings URL action).

/** The pure parts of an Odoo error action. */
export interface FacturaeErrorAction {
  readonly name: string;
  readonly type?: 'ir.actions.act_url' | 'ir.actions.act_window';
  readonly target?: string;
  readonly url?: string;
  readonly recordIds?: readonly number[];
}

/** One entry of Odoo's actionable-errors dict. */
export interface FacturaeExportError {
  readonly level: 'danger';
  readonly message: string;
  readonly actionText: string;
  readonly action: FacturaeErrorAction;
}

/** Odoo's error dict, keyed like the widget keys it uses. */
export type FacturaeExportErrors = Readonly<Record<string, FacturaeExportError>>;

/** A company as the company check reads it. */
export interface CompanyCheckInput {
  readonly id?: number;
  readonly currencyCode?: string | null;
  readonly hasFacturaeCertificate: boolean;
}

/** A partner as the partner check reads it. */
export interface PartnerCheckInput {
  readonly id?: number;
  readonly isCompany: boolean;
  readonly vat?: string | null;
}

function recordIds(records: readonly { readonly id?: number }[]): number[] {
  return records.flatMap((record) => (record.id === undefined ? [] : [record.id]));
}

/**
 * _l10n_es_edi_facturae_export_check (res_partner.py:78-88): a partner must be
 * a company or carry a VAT number.
 */
export function partnerExportCheck(partners: readonly PartnerCheckInput[]): FacturaeExportErrors {
  const invalid = partners.filter((partner) => !(partner.isCompany || partner.vat));
  if (!invalid.length) return {};
  return {
    l10n_es_edi_facturae_partner_check: {
      level: 'danger',
      message: 'Partner must be a company or have a VAT number',
      actionText: 'View Partner(s)',
      action: { name: 'Check Partner(s)', recordIds: recordIds(invalid) },
    },
  };
}

/**
 * _l10n_es_edi_facturae_export_check (res_company.py:11-35): the company
 * currency must be set (Odoo only checks that it is set, not that it is EUR,
 * despite the message) and the company needs a Facturae certificate.
 */
export function companyExportCheck(companies: readonly CompanyCheckInput[]): FacturaeExportErrors {
  const errors: Record<string, FacturaeExportError> = {};
  const withoutCurrency = companies.filter((company) => !company.currencyCode);
  if (withoutCurrency.length) {
    errors.l10n_es_edi_facturae_company_currency_check = {
      level: 'danger',
      message: "The company's currency must be set to Euro (€).",
      actionText: 'View Company(s)',
      action: { name: 'Check Company Data', recordIds: recordIds(withoutCurrency) },
    };
  }
  const withoutCertificate = companies.filter((company) => !company.hasFacturaeCertificate);
  if (withoutCertificate.length) {
    errors.l10n_es_edi_company_facturae_certificate_check = {
      level: 'danger',
      message: 'Company must have a valid Factura-e certificate configured.',
      actionText: 'View Certificate(s)',
      action: {
        name: 'Settings',
        type: 'ir.actions.act_url',
        target: 'self',
        url: '/odoo/settings#certificates_settings',
      },
    };
  }
  return errors;
}

/** Odoo's mapped() dedupes by id; records without an id are kept as given. */
function dedupeById<T extends { readonly id?: number }>(records: readonly T[]): T[] {
  const seen = new Set<number>();
  const result: T[] = [];
  for (const record of records) {
    if (record.id !== undefined) {
      if (seen.has(record.id)) continue;
      seen.add(record.id);
    }
    result.push(record);
  }
  return result;
}

/**
 * _l10n_es_edi_facturae_export_data_check (account_move.py:173-181): the merge
 * of every company check and every partner check.
 */
export function exportDataCheck(
  companies: readonly CompanyCheckInput[],
  partners: readonly PartnerCheckInput[],
): FacturaeExportErrors {
  return {
    ...companyExportCheck(dedupeById(companies)),
    ...partnerExportCheck(dedupeById(partners)),
  };
}

/** One move as _get_alerts (account_move_send.py:49-62) reads it. */
export interface AlertMoveInput {
  readonly selected: boolean;
  readonly company: CompanyCheckInput;
  readonly partner: PartnerCheckInput;
}

/**
 * _get_alerts (account_move_send.py:49-62): run the export checks for the
 * moves that requested Factura-e (extra edi selected or the partner's format).
 * Odoo updates the alert dict with these entries; the port returns them.
 */
export function getFacturaeAlerts(moves: readonly AlertMoveInput[]): FacturaeExportErrors {
  const selected = moves.filter((move) => move.selected);
  return exportDataCheck(
    selected.map((move) => move.company),
    selected.map((move) => move.partner),
  );
}
