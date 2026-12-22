// Pure port of the export selection and naming decisions of Odoo 20
// l10n_hu_edi:
// - odoo-old/addons/l10n_hu_edi/wizard/l10n_hu_edi_tax_audit_export.py:46-69
//   (_compute_filename) and :71-105 (action_export domain)
// - odoo-old/addons/l10n_hu_edi/wizard/l10n_hu_edi_receive_bills_wizard.py:16-44
// - odoo-old/addons/l10n_hu_edi/models/account_move.py:1078-1111
//   (_l10n_hu_edi_parse_digest_response move domain)
// The searches, zip writing and record actions are left to the caller.

/** An Odoo domain: a list of `[field, operator, value]` leaves. */
export type OdooDomain = Array<[string, string, unknown]>;

export const HU_PURCHASE_MOVE_TYPES = ['in_invoice', 'in_refund'] as const;

export interface TaxAuditSelection {
  readonly selectionMode: 'date' | 'name';
  readonly dateFrom?: string | null;
  readonly dateTo?: string | null;
  readonly nameFrom?: string | null;
  readonly nameTo?: string | null;
}

/** The posted Hungarian customer invoice/refund base domain (wizard:47-51,73-77). */
export function taxAuditBaseDomain(): OdooDomain {
  return [
    ['move_type', 'in', ['out_invoice', 'out_refund']],
    ['state', '=', 'posted'],
    ['country_code', '=', 'HU'],
  ];
}

/** action_export domain (wizard:71-95): base domain plus the selected range. */
export function taxAuditExportDomain(selection: TaxAuditSelection): OdooDomain {
  const domain = taxAuditBaseDomain();
  if (selection.selectionMode === 'date') {
    if (selection.dateFrom) domain.push(['date', '>=', selection.dateFrom]);
    if (selection.dateTo) domain.push(['date', '<=', selection.dateTo]);
  } else {
    if (selection.nameFrom) domain.push(['name', '>=', selection.nameFrom]);
    if (selection.nameTo) domain.push(['name', '<=', selection.nameTo]);
  }
  return domain;
}

export interface TaxAuditFilenameInput extends TaxAuditSelection {
  readonly today: string;
  readonly firstInvoiceDate?: string | null;
  readonly firstInvoiceName?: string | null;
  readonly lastInvoiceName?: string | null;
}

/**
 * _compute_filename (wizard:46-69): `export_<from>_<to>.zip` (dates) or
 * `export_<from>_<to>.zip` with slashes removed (names), filling the missing
 * bounds from the first/last matching invoice or today. When no invoice exists
 * Odoo interpolates the field's `False`, kept here as the literal 'False'.
 */
export function taxAuditExportFilename(input: TaxAuditFilenameInput): string {
  if (input.selectionMode === 'date') {
    const dateFrom = input.dateFrom || input.firstInvoiceDate || 'False';
    const dateTo = input.dateTo || input.today;
    return `export_${dateFrom}_${dateTo}.zip`;
  }
  const nameFrom = input.nameFrom || input.firstInvoiceName || 'False';
  const nameTo = input.nameTo || input.lastInvoiceName || 'False';
  return `export_${nameFrom.replaceAll('/', '')}_${nameTo.replaceAll('/', '')}.zip`;
}

/**
 * action_receive_bills interval guard (receive_bills_wizard.py:20-21): the NAV
 * query interval is at most 35 days.
 */
export function receiveBillsIntervalError(datetimeFrom: Date, datetimeTo: Date): string | null {
  if (datetimeTo.getTime() - datetimeFrom.getTime() > 35 * 24 * 60 * 60 * 1000) {
    return 'The length of the interval specified by the query parameter can be up to 35 days.';
  }
  return null;
}

/** action_receive_bills notification (receive_bills_wizard.py:29-41). */
export function receiveBillsNotification(moveCount: number): { type: 'success'; message: string } {
  return {
    type: 'success',
    message: moveCount
      ? 'Bills were successfully received from NAV.'
      : 'No bills received from NAV.',
  };
}

export interface DigestMoveDomainInput {
  readonly companyIds: readonly number[];
  readonly ref: string;
  readonly taxpayerId: string;
}

/**
 * The move domain of _l10n_hu_edi_parse_digest_response (account_move.py:1085-1094):
 * company consistency, purchase types, the NAV reference and a VAT prefix match.
 * Odoo then filters `l10n_hu_eu_vat` in Python because it is not stored; that
 * filter is not part of the domain.
 */
export function digestMoveDomain(input: DigestMoveDomainInput): OdooDomain {
  const companyDomain: OdooDomain = input.companyIds.length
    ? [['company_id', 'in', [...input.companyIds, false]]]
    : [['company_id', '=', false]];
  return [
    ...companyDomain,
    ['move_type', 'in', [...HU_PURCHASE_MOVE_TYPES]],
    ['ref', '=', input.ref],
    ['partner_id.vat', '=ilike', `${input.taxpayerId}%`],
  ];
}
