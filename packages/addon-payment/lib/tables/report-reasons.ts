// Availability report reasons, ported from Odoo 20
// `addons/payment/const.py` REPORT_REASONS_MAPPING (const.py:657-666).
// Odoo wraps each value in LazyTranslate; the English source text is kept
// here and translation is the presentation layer's concern.

/** Reason key -> English message used in the availability report. */
export const REPORT_REASONS_MAPPING = {
  duplicate_code: 'Payment method with duplicate code',
  exceed_min_or_max_amount: 'Minimum or maximum amount exceeded',
  express_checkout_not_supported: 'Express checkout not supported',
  incompatible_country: 'Incompatible country',
  incompatible_currency: 'Incompatible currency',
  incompatible_website: 'Incompatible website',
  manual_capture_not_supported: 'Manual capture not supported',
  tokenization_not_supported: 'Tokenization not supported',
  validation_not_supported: 'Tokenization without payment no supported',
} as const;

export type ReportReason = keyof typeof REPORT_REASONS_MAPPING;
