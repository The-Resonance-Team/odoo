// POS receipt decisions for the Saudi e-invoicing localization.
//
// Source: odoo-old/addons/l10n_sa_edi_pos/receipt/pos_order_receipt.py:9-17,
// receipt/pos_order_receipt.xml:4-11, receipt/pos_receipt_common.xml:5-20 and
// static/src/overrides/utils/printer/generate_printer_data.js:7-13
// (Odoo 20 @ 67611077d3ee). QWeb rendering and the QR image stay out of scope:
// these functions decide what the receipt shows from plain values.

import { SA_COUNTRY_CODE } from './company';
import type { EdiState } from './types';
import { isNotLegal } from './zatca';

/** The receipt keys the Python extension sets (pos_order_receipt.py:9-17). */
export interface SaReceiptPlan {
  /** `conditions.code_sa`: the company is Saudi. */
  readonly codeSa: boolean;
  /** `conditions.l10n_sa_not_legal`. */
  readonly notLegal: boolean;
  /**
   * The QR source to render into `image.sa_qr_code`, or null when the key is
   * removed (Odoo renders the image with `_order_receipt_generate_qr_code`).
   */
  readonly saQrCode: string | null;
}

/** Inputs of the Python receipt extension. */
export interface SaReceiptInput {
  /** `self.company_id.country_id.code`. */
  readonly companyCountryCode: string | null | undefined;
  /** `self.l10n_sa_invoice_qr_code_str`, related to the account move. */
  readonly qrCodeStr: string | null | undefined;
  /** `self.l10n_sa_invoice_edi_state`, related to the account move. */
  readonly ediState: EdiState;
}

/**
 * `order_receipt_generate_data` (receipt/pos_order_receipt.py:9-17): sets
 * `conditions.code_sa` from the company country and `l10n_sa_not_legal` from
 * the QR code and EDI state. A legal document stores the ZATCA QR image; an
 * illegal one removes any inherited `sa_qr_code`. The image rendering is out
 * of scope, so the plan returns the QR source string or null for removal.
 */
export function posOrderReceiptPlan(input: SaReceiptInput): SaReceiptPlan {
  const notLegal = isNotLegal(input.qrCodeStr, input.ediState);
  return {
    codeSa: input.companyCountryCode === SA_COUNTRY_CODE,
    notLegal,
    saQrCode: notLegal ? null : (input.qrCodeStr ?? null),
  };
}

/** The conditions the printer patch sets (generate_printer_data.js:7-13). */
export interface PrinterReceiptConditions {
  readonly codeSa: boolean;
  readonly notLegal: boolean;
}

/**
 * `GeneratePrinterData.generateReceiptData`
 * (static/src/overrides/utils/printer/generate_printer_data.js:7-13): the
 * printer path sets `code_sa` from `isInvoiceMandatoryForSA` (not from the
 * company country, unlike the Python receipt) and `l10n_sa_not_legal` from
 * the order's `notLegal` getter.
 */
export function printerReceiptConditions(input: {
  readonly isInvoiceMandatory: boolean;
  readonly qrCodeStr: string | null | undefined;
  readonly ediState: EdiState;
}): PrinterReceiptConditions {
  return {
    codeSa: input.isInvoiceMandatory,
    notLegal: isNotLegal(input.qrCodeStr, input.ediState),
  };
}

/** The header notice template flags (pos_order_receipt.xml:4-11). */
export interface NotLegalNotice {
  readonly show: boolean;
  readonly showArabic: boolean;
}

/**
 * Receipt header template (receipt/pos_order_receipt.xml:4-11): the
 * "THIS IS NOT A LEGAL DOCUMENT" notice shows for a Saudi receipt that is not
 * a settlement and not legal; the Arabic line is added only for a bilingual
 * receipt, and only while the notice shows. QWeb rendering is out of scope.
 */
export function notLegalNotice(input: {
  readonly isSettlement: boolean;
  readonly notLegal: boolean;
  readonly codeSa: boolean;
  readonly dualLanguageReceipt: boolean;
}): NotLegalNotice {
  const show = !input.isSettlement && input.notLegal && input.codeSa;
  return { show, showArabic: show && input.dualLanguageReceipt };
}

/** The company fields the common receipt prints (pos_receipt_common.xml). */
export interface SaCompanyReceiptFields {
  readonly l10n_sa_edi_building_number?: string | null;
  readonly l10n_sa_edi_plot_identification?: string | null;
  readonly l10n_sa_edi_additional_identification_scheme?: string | null;
  readonly l10n_sa_edi_additional_identification_number?: string | null;
}

/** One label/value row of the company information block. */
export interface ReceiptIdentificationRow {
  readonly label: string;
  readonly value: string;
}

/**
 * Company information rows (receipt/pos_receipt_common.xml:5-20): the
 * building number, the plot identification and the additional identification
 * number are each shown only when set; the additional row's label is the
 * scheme followed by ':' when a scheme is set, otherwise empty.
 */
export function companyIdentificationRows(
  company: SaCompanyReceiptFields,
): ReceiptIdentificationRow[] {
  const rows: ReceiptIdentificationRow[] = [];
  if (company.l10n_sa_edi_building_number) {
    rows.push({ label: 'Building:', value: company.l10n_sa_edi_building_number });
  }
  if (company.l10n_sa_edi_plot_identification) {
    rows.push({ label: 'Plot:', value: company.l10n_sa_edi_plot_identification });
  }
  if (company.l10n_sa_edi_additional_identification_number) {
    rows.push({
      label: company.l10n_sa_edi_additional_identification_scheme
        ? `${company.l10n_sa_edi_additional_identification_scheme}:`
        : '',
      value: company.l10n_sa_edi_additional_identification_number,
    });
  }
  return rows;
}
