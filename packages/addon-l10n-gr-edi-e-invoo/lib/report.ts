/**
 * Invoice report values of the e-invoo provider.
 *
 * Odoo 20 `l10n_gr_edi_e_invoo/models/account_move.py:11-13,232-272` and
 * `views/report_invoice.xml`.
 */
import { compareDocuments, type DocumentSnapshot } from './documents';

/** Provider name shown on the invoice report (account_move.py:11). */
export const E_INVOO_PROVIDER_NAME = 'Methodoos ΙΚΕ';
/** Provider website (account_move.py:12). */
export const E_INVOO_PROVIDER_WEBSITE = 'https://e-invoo.com';
/** YPAHES software licence (account_move.py:13). */
export const E_INVOO_SOFTWARE_LICENSE = '2026_04_137Methodoos_001_e-invoo_V1_30042026';

/** Document fields the report values read. */
export interface ReportDocumentSnapshot extends DocumentSnapshot {
  mydataUrl?: string | null;
  mydataUid?: string | null;
  mydataAuthenticationCode?: string | null;
  providerQrUrl?: string | null;
  providerInvoiceIdentifier?: string | null;
}

/** Barcode parameters Odoo passes to `ir.actions.report.barcode` (account_move.py:262-270). */
export interface BarcodeRequest {
  barcode_type: 'QR';
  value: string;
  width: 180;
  height: 180;
  quiet: 0;
}

/** Values handed to the invoice report. */
export interface ExtraInvoiceReportValues {
  mydata_mark?: string | null;
  mydata_cls_mark?: string | null;
  mydata_uid?: string | null;
  mydata_authentication_code?: string | null;
  provider_invoice_identifier?: string | null;
  verification_url?: string | null;
  provider_name?: string;
  provider_website?: string;
  provider_software_license?: string;
  invoice_datetime?: string;
  barcode_request?: BarcodeRequest;
}

/**
 * Document the report values come from, or `null`.
 *
 * Odoo 20 `account_move.py:235-239`: documents in state `invoice_sent` or
 * `bill_sent`, in recordset order, first one.
 */
export function reportDocument(
  documents: readonly ReportDocumentSnapshot[],
): ReportDocumentSnapshot | null {
  const candidates = documents
    .filter((document) => document.state === 'invoice_sent' || document.state === 'bill_sent')
    .slice()
    .sort(compareDocuments);
  return candidates[0] ?? null;
}

/**
 * Values the e-invoo extension adds to the invoice report.
 *
 * Odoo 20 `account_move.py:232-272`
 * (`_l10n_gr_edi_get_extra_invoice_report_values`): the verification URL is
 * the provider QR URL when present, else the AADE myDATA URL; provider
 * identification values are added only for provider-issued invoices, and a QR
 * barcode is requested when there is a verification URL. Odoo embeds the
 * rendered barcode as an image data URI (`barcode_src`), which needs the
 * report engine; this port returns the barcode request parameters instead.
 */
export function extraInvoiceReportValues(
  documents: readonly ReportDocumentSnapshot[],
): ExtraInvoiceReportValues {
  const document = reportDocument(documents);
  if (!document) {
    return {};
  }
  const verificationUrl = document.providerQrUrl || document.mydataUrl || null;
  const values: ExtraInvoiceReportValues = {
    mydata_mark: document.mydataMark ?? null,
    mydata_cls_mark: document.mydataClsMark ?? null,
    mydata_uid: document.mydataUid ?? null,
    mydata_authentication_code: document.mydataAuthenticationCode ?? null,
    provider_invoice_identifier: document.providerInvoiceIdentifier ?? null,
    verification_url: verificationUrl,
  };
  if (document.providerInvoiceIdentifier) {
    values.provider_name = E_INVOO_PROVIDER_NAME;
    values.provider_website = E_INVOO_PROVIDER_WEBSITE;
    values.provider_software_license = E_INVOO_SOFTWARE_LICENSE;
    values.invoice_datetime = document.datetime;
  }
  if (verificationUrl) {
    values.barcode_request = {
      barcode_type: 'QR',
      value: verificationUrl,
      width: 180,
      height: 180,
      quiet: 0,
    };
  }
  return values;
}
