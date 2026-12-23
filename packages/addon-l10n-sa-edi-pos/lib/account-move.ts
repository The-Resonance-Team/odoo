// account.move extensions for the Saudi POS e-invoicing localization.
//
// Source: odoo-old/addons/l10n_sa_edi_pos/models/account_move.py:7-49,
// models/account_edi_xml_ubl_21_zatca.py:7-14 and
// models/l10n_sa_edi_document.py:8-12 (Odoo 20 @ 67611077d3ee).
// Recordsets, computes, the ZATCA submission and the PDF service stay in the
// caller: these functions decide values and whether an action runs.

import type { Id } from './types';

/** Inputs of the ZATCA payment means code. */
export interface PaymentMeansInput {
  /** The code returned by `super()._l10n_sa_get_payment_means_code()`. */
  readonly baseCode: string;
  /** `invoice.l10n_sa_invoice_type` ('simplified', 'tax', ...). */
  readonly invoiceType: string | null | undefined;
  /**
   * `payment_method_id.type` of each `pos_order_ids.payment_ids` entry, in
   * order ('cash', 'bank', 'pay_later').
   */
  readonly posPaymentMethodTypes: readonly string[];
}

/**
 * `_l10n_sa_get_payment_means_code`
 * (account_edi_xml_ubl_21_zatca.py:7-14): a simplified invoice paid through POS
 * uses the type of its first POS payment method; every other invoice keeps the
 * `super()` code. Odoo tests `pos_order_ids.payment_ids`, so an empty payment
 * list keeps the base code. The UN/ECE 4461 number for the returned key is
 * `l10n_sa_edi`'s mapping, not this addon's.
 */
export function paymentMeansCode(input: PaymentMeansInput): string {
  if (input.invoiceType === 'simplified' && input.posPaymentMethodTypes.length) {
    return input.posPaymentMethodTypes[0];
  }
  return input.baseCode;
}

/** `_compute_qr_code_str` input. */
export interface QrCodeStrInput {
  /** The value the inherited compute produced. */
  readonly baseQrCode: string | null;
  /** `o._is_settle_or_deposit_order()` per `pos_order_ids`, in order. */
  readonly posOrderSettleOrDeposit: readonly boolean[];
}

/**
 * `_compute_qr_code_str` (account_move.py:7-12): an invoice linked to any POS
 * settlement or deposit order has no ZATCA QR code (`False`, null here);
 * otherwise the inherited compute value is kept.
 */
export function qrCodeStr(input: QrCodeStrInput): string | null {
  return input.posOrderSettleOrDeposit.some(Boolean) ? null : input.baseQrCode;
}

/** One `account.move` row of the POS data read by `_load_pos_data_read`. */
export interface PosMoveDataRecord {
  readonly id: Id;
  readonly [key: string]: unknown;
}

/**
 * `_l10n_sa_get_alerts()` grouped by move id: alert key to its values. The
 * POS only keeps each alert's message.
 */
export type PosMoveAlerts = ReadonlyMap<Id, Readonly<Record<string, { readonly message: string }>>>;

/** `_load_pos_data_read` input (account_move.py:40-49). */
export interface PosMoveDataInput {
  readonly data: readonly PosMoveDataRecord[];
  /** `self.env.company.country_id.code`. */
  readonly companyCountryCode: string | null | undefined;
  readonly alertsById: PosMoveAlerts;
}

/**
 * `_load_pos_data_read` (account_move.py:40-49): for a Saudi company every
 * loaded move gets its ZATCA alerts reduced to `{message}` entries under
 * `_l10n_sa_alerts`, in the alert dict's insertion order. Records without
 * alerts and unknown ids are left unchanged, and an empty data list is
 * returned as is. The original method reads the company context and calls the
 * account-move alert validator; both are inputs here.
 *
 * Unlike Odoo, which mutates the data dicts, this returns a new list of
 * shallow copies and leaves the input untouched.
 */
export function posMoveDataWithAlerts(input: PosMoveDataInput): PosMoveDataRecord[] {
  const result = input.data.map((record) => ({ ...record }));
  if (!result.length || input.companyCountryCode !== 'SA') {
    return result;
  }
  for (const record of result) {
    const alerts = input.alertsById.get(record.id);
    if (alerts && Object.keys(alerts).length) {
      record._l10n_sa_alerts = Object.values(alerts).map((alert) => ({
        message: alert.message,
      }));
    }
  }
  return result;
}

/**
 * `_l10n_sa_get_resource_field_mapping` (l10n_sa_edi_document.py:8-12): the
 * ZATCA document also resolves a `pos.order` resource through `pos_order_id`.
 * The inherited mapping is an input; an existing `pos.order` key is
 * overridden, like the Python dict literal.
 */
export function resourceFieldMapping(
  base: Readonly<Record<string, string>>,
): Record<string, string> {
  return { ...base, 'pos.order': 'pos_order_id' };
}

/** The result of the on-demand invoice PDF plan. */
export interface InvoicePdfPlan {
  readonly generateAndSend: boolean;
  /** Odoo passes an empty list: no email and no ZATCA resubmission. */
  readonly sendingMethods: readonly string[];
}

/**
 * `l10n_sa_pos_ensure_invoice_pdf` (account_move.py:24-38): the PDF is
 * generated only when the invoice has none yet, with an empty sending-method
 * list so no email is sent and ZATCA is not submitted again. Generating and
 * sending the PDF is the caller's.
 */
export function invoicePdfPlan(hasInvoicePdfReportId: boolean): InvoicePdfPlan {
  return { generateAndSend: !hasInvoicePdfReportId, sendingMethods: [] };
}
