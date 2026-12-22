// NAV code vocabularies of Odoo 20 l10n_hu_edi that the invoice payload uses.
// Source: odoo-old/addons/l10n_hu_edi/models/product.py:9-25,
// odoo-old/addons/l10n_hu_edi/models/account_move.py:30-40 (payment mode),
// odoo-old/addons/l10n_hu_edi/wizard/l10n_hu_edi_cancellation.py:21-27.

/** `product.template.l10n_hu_product_code_type` selection. */
export const HU_NAV_PRODUCT_CODE_TYPES = [
  'VTSZ',
  'SZJ',
  'TESZOR',
  'KN',
  'AHK',
  'KT',
  'CSK',
  'EJ',
  'OTHER',
] as const;

export type HuNavProductCodeType = (typeof HU_NAV_PRODUCT_CODE_TYPES)[number];

/** `account.move.l10n_hu_payment_mode` selection. */
export const HU_NAV_PAYMENT_MODES = ['TRANSFER', 'CASH', 'CARD', 'VOUCHER', 'OTHER'] as const;

export type HuNavPaymentMode = (typeof HU_NAV_PAYMENT_MODES)[number];

/** Technical annulment codes of the cancellation wizard. */
export const HU_ANNULMENT_CODES = [
  'ERRATIC_DATA',
  'ERRATIC_INVOICE_NUMBER',
  'ERRATIC_INVOICE_ISSUE_DATE',
] as const;

export type HuAnnulmentCode = (typeof HU_ANNULMENT_CODES)[number];
