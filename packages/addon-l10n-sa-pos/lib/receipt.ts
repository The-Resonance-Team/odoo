// POS receipt decisions for the Saudi localization.
//
// Sources (Odoo 20 @ 67611077d3ee):
// - odoo-old/addons/l10n_sa_pos/receipt/pos_order_receipt.py:12-19
// - odoo-old/addons/l10n_sa_pos/static/src/app/utils/printer/generate_printer_data.js:7-16
// - odoo-old/addons/l10n_sa_pos/static/src/overrides/models/pos_order.js:6-40
// - odoo-old/addons/l10n_sa_pos/receipt/pos_order_receipt.xml:4-31
//
// The QWeb rendering, the ZXing image and the DOM stay out of scope: these
// functions decide what the receipt shows from plain values.

/** The receipt data the Odoo methods fill in. */
export type SaReceiptData = {
  image: Record<string, unknown>;
  conditions: Record<string, unknown>;
};

export type SaReceiptDataInput = {
  /** `isSACompany` (pos_order.js:6-8): the company country is Saudi Arabia. */
  isSaCompany: boolean;
  /** The rendered QR, or false when no QR is generated (pos_order.js:24). */
  qrCode: string | false;
};

/**
 * `order_receipt_generate_data` (pos_order_receipt.py:12-19) and
 * `generateReceiptData` (generate_printer_data.js:7-16): for a Saudi company
 * set `conditions.code_sa` and store the QR in `image.sa_qr_code`.
 *
 * Unlike the Odoo methods, which mutate the data dict, this returns a merged
 * copy; the input is left untouched.
 */
export function applySaReceiptData(data: SaReceiptData, input: SaReceiptDataInput): SaReceiptData {
  if (!input.isSaCompany) {
    return data;
  }
  return {
    ...data,
    image: { ...data.image, sa_qr_code: input.qrCode },
    conditions: { ...data.conditions, code_sa: true },
  };
}

/**
 * `generateQrcode` (pos_order.js:10-25): a QR is generated only for a Saudi
 * company and not for a settlement/deposit order; every other case returns
 * false.
 */
export function shouldGenerateSaQrCode(isSaCompany: boolean, isSettlement: boolean): boolean {
  return isSaCompany && !isSettlement;
}

/**
 * `isSimplified` (pos_order.js:38-40) and the receipt's simplified-title
 * condition (pos_order_receipt.xml:16): true when there is no commercial
 * partner or it is not a company.
 */
export function isSimplifiedReceipt(partnerIsCompany: boolean | null | undefined): boolean {
  return !partnerIsCompany;
}

export type SaReceiptTemplateInput = {
  /** `conditions.code_sa`, set when the company is Saudi. */
  codeSa: boolean;
  /** `conditions.l10n_sa_not_legal`. */
  notLegal: boolean;
  /** `conditions.l10n_gcc_is_settlement`. */
  isSettlement: boolean;
  /** `order.state`. */
  orderState: string;
  /** `partner.is_company`, or null/undefined when there is no partner. */
  partnerIsCompany: boolean | null | undefined;
  /** `order.l10n_sa_reason_value`, the computed reason label. */
  reasonValue: string | false | null | undefined;
  /** `conditions.l10n_gcc_dual_language_receipt`. */
  dualLanguageReceipt: boolean;
};

export type SaReceiptTemplateFlags = {
  showQrCode: boolean;
  /** undefined means the template keeps the inherited value. */
  showTitle: boolean | undefined;
  /** undefined means the template keeps the inherited value. */
  showSimplifiedTitle: boolean | undefined;
  showOrderReason: boolean;
  reasonLabel: string;
};

/**
 * The conditions of the receipt header and body
 * (pos_order_receipt.xml:4-31). `undefined` is the `t-set ... t-if` that did
 * not run, so the inherited template value stays.
 */
export function saReceiptTemplateFlags(input: SaReceiptTemplateInput): SaReceiptTemplateFlags {
  return {
    // Line 6: the QR image is hidden on documents flagged as not legal.
    showQrCode: input.codeSa && !input.notLegal,
    // Lines 10-12: a Saudi order only gets the full title when not draft.
    showTitle: input.codeSa ? input.orderState !== 'draft' : undefined,
    // Lines 13-17: simplified (B2C) receipts, never for a settlement.
    showSimplifiedTitle: input.codeSa
      ? !input.isSettlement && input.codeSa && isSimplifiedReceipt(input.partnerIsCompany)
      : undefined,
    // Line 22: the ZATCA reason is printed only when one is selected.
    showOrderReason: input.codeSa && Boolean(input.reasonValue),
    // Lines 24-25: bilingual receipts use the long bilingual label.
    reasonLabel: input.dualLanguageReceipt
      ? 'Reason / سبب إصدار الإشعار من الأسباب التالية'
      : 'Reason:',
  };
}
