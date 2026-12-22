// Port of the ETA submission alerts.
//
// Source: odoo-old/addons/l10n_eg_edi_eta/models/account_move.py:254-445.
// The ORM record filters become plain predicates over the input values; the
// action records Odoo puts next to each message are the caller's concern.
// Messages are the English source strings (the _() translation is not ported).

import { hasEtaMissingAddressData, type EtaAddressPartner } from './partner';

export interface EtaAlertPartner extends EtaAddressPartner {
  readonly countryCode: string | null;
  readonly commercialCountryCode?: string | null;
  readonly commercialIsCompany?: boolean;
}

export interface EtaAlertProduct {
  readonly etaCode?: string | null;
  readonly barcode?: string | null;
  /** `product.product.type`. */
  readonly type?: string;
  readonly weight?: number;
}

export interface EtaAlertLine {
  readonly displayType: string;
  readonly hasTax: boolean;
  readonly product?: EtaAlertProduct | null;
  readonly name?: string | null;
}

export interface EtaAlertMove {
  readonly company: {
    readonly apiMode: string | null | undefined;
    readonly clientIdentifier?: string | null;
    readonly clientSecret?: string | null;
  };
  readonly journal: {
    readonly branch?: EtaAlertPartner | null;
    readonly activityTypeCode?: string | null;
    readonly branchIdentifier?: string | null;
  };
  readonly partner?: EtaAlertPartner | null;
  /** `invoice_date`, YYYY-MM-DD. */
  readonly invoiceDate: string | null;
  /** `delivery_date`, YYYY-MM-DD. */
  readonly deliveryDate?: string | null;
  readonly lines: readonly EtaAlertLine[];
  readonly isExport: boolean;
  /** `_get_l10n_eg_eta_document_type()`. */
  readonly documentType: string;
  readonly origin?: { readonly uuid?: string | null } | null;
  readonly isSigned: boolean;
}

export interface EtaAlert {
  readonly key: string;
  readonly level: 'danger';
  readonly message: string;
}

export interface EtaAlertOptions {
  /** YYYY-MM-DD, `fields.Datetime.now().date()`. */
  readonly today: string;
  /** `env.context.get('check_is_invoice_signed', True)`. */
  readonly checkIsInvoiceSigned?: boolean;
  /** `env.user.has_group('uom.group_uom')`. */
  readonly hasUomGroup?: boolean;
}

const isProductLine = (line: EtaAlertLine): boolean =>
  !['line_section', 'line_subsection', 'line_note'].includes(line.displayType);

function missingPartnerAddress(partner: EtaAlertPartner | null | undefined): boolean {
  if (!partner) return false;
  return hasEtaMissingAddressData({
    street: partner.street,
    city: partner.city,
    countryCode: partner.countryCode,
    buildingNo: partner.buildingNo,
    vat: partner.vat,
    commercialCountryCode: partner.commercialCountryCode,
    commercialIsCompany: partner.commercialIsCompany,
  });
}

/**
 * `_get_l10n_eg_edi_alerts` (account_move.py:254-445), in Odoo's alert order.
 * A repeated key keeps its first position and takes the last message, as in a
 * Python dict: the product-code alert overwrites the line-without-product one.
 */
export function getEtaAlerts(moves: readonly EtaAlertMove[], options: EtaAlertOptions): EtaAlert[] {
  const alerts = new Map<string, EtaAlert>();
  const set = (key: string, message: string): void => {
    alerts.set(key, { key, level: 'danger', message });
  };

  if (
    moves.some(
      (move) =>
        move.company.apiMode !== 'demo' &&
        (!move.company.clientIdentifier || !move.company.clientSecret),
    )
  ) {
    set(
      'eg_eta_edi_no_client_id_secret',
      'Please configure Client ID and Secret Key for the Company(s).',
    );
  }
  if (moves.some((move) => missingPartnerAddress(move.journal.branch))) {
    set(
      'eg_eta_edi_missing_company_address',
      'Please fill in the address details for the following Journal Branches',
    );
  }
  if (moves.some((move) => missingPartnerAddress(move.partner))) {
    set(
      'eg_eta_edi_missing_partner_address',
      'Please fill in the address details for the following partners.',
    );
  }
  if (
    moves.some(
      (move) =>
        !(move.journal.branch && move.journal.activityTypeCode && move.journal.branchIdentifier),
    )
  ) {
    set(
      'eg_eta_edi_journal_not_configured',
      'Please configure Egyptian ETA Settings on the Journal(s).',
    );
  }
  if (moves.some((move) => move.invoiceDate !== null && move.invoiceDate > options.today)) {
    set(
      'eg_eta_edi_moves_with_future_dates',
      'Please set the invoice date to be either less than or equal to today.',
    );
  }

  const lines = moves.flatMap((move) => move.lines.filter(isProductLine));
  if (lines.some((line) => !line.hasTax)) {
    set('eg_eta_edi_no_tax_lines', 'Please make sure that there is tax in each invoice lines.');
  }
  if (lines.some((line) => !line.product)) {
    set(
      'eg_eta_edi_lines_without_product',
      'Please make sure that following invoice lines have a product in them.',
    );
  }
  if (lines.some((line) => (line.name ?? '').length > 500)) {
    set(
      'eg_eta_edi_lines_with_invalid_name',
      'The product description exceeds the ETA limit of 500 characters (including spaces) for some invoice lines. ' +
        'Please shorten the description and try again.',
    );
  }
  if (lines.some((line) => line.product && !line.product.etaCode && !line.product.barcode)) {
    set(
      'eg_eta_edi_lines_without_product',
      'Please make sure that following products have barcode or ETA Item code set on them.',
    );
  }
  if ((options.checkIsInvoiceSigned ?? true) && moves.some((move) => !move.isSigned)) {
    set('eg_eta_edi_moves_not_signed', 'Invoice needs to be signed before ETA submission.');
  }

  const exportMoves = moves.filter((move) => move.isExport);
  const exportLines = exportMoves.flatMap((move) => move.lines.filter(isProductLine));
  if (
    exportLines.some(
      (line) => line.product && line.product.type === 'consu' && (line.product.weight ?? 0) <= 0,
    )
  ) {
    let message =
      'All product weights must be greater than 0 for export invoices, as required by the Egyptian Tax Authority (ETA). ' +
      'Please update the weight on the product form to proceed.';
    if (!options.hasUomGroup) {
      message +=
        ' Make sure to enable the use of Units of Measure in the accounting settings in order to display the weight on products.';
    }
    set('eg_eta_edi_export_products_with_invalid_weight', message);
  }
  if (exportMoves.some((move) => !move.deliveryDate)) {
    set('eg_eta_edi_export_no_delivery_date', 'Please set the delivery date.');
  }

  const exportNotes = moves.filter(
    (move) => move.documentType === 'ec' || move.documentType === 'ed',
  );
  if (exportNotes.some((move) => !move.origin)) {
    set(
      'eg_eta_edi_export_note_without_origin',
      'Please create this export credit/debit note from the original export invoice.',
    );
  }
  if (exportNotes.some((move) => move.origin && !move.origin.uuid)) {
    set(
      'eg_eta_edi_export_origin_not_sent',
      'Please send the original export invoices to the ETA first.',
    );
  }

  return [...alerts.values()];
}
