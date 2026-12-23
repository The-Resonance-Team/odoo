/**
 * Payload values of the delivery guide mail flow: the data references and the
 * rendered subject and attachment name.
 */

/** `email_template_ar_remitos_delivery_guide` (data/mail_template_data.xml). */
export const DELIVERY_GUIDE_TEMPLATE_XMLID =
  'l10n_ar_stock.email_template_ar_remitos_delivery_guide';

/** `action_delivery_guide_report_pdf` (views/report_delivery_guide.xml). */
export const DELIVERY_GUIDE_REPORT_XMLID = 'l10n_ar_stock.action_delivery_guide_report_pdf';

/** `ir_cron_l10n_ar_send_delivery_guide` (data/ir_cron_data.xml). */
export const DELIVERY_GUIDE_CRON_XMLID = 'l10n_ar_stock.ir_cron_l10n_ar_send_delivery_guide';

/** Values of the rendered delivery guide mail subject. */
export interface DeliveryGuideMailSubjectInput {
  /** `object.company_id.name`. */
  readonly companyName: string;
  /** `object.l10n_ar_delivery_guide_number`. */
  readonly guideNumber: string;
}

/**
 * The mail subject of data/mail_template_data.xml:
 * `{{ object.company_id.name }} Document (Ref {{ object.l10n_ar_delivery_guide_number }})`.
 */
export function deliveryGuideMailSubject(input: DeliveryGuideMailSubjectInput): string {
  return `${input.companyName} Document (Ref ${input.guideNumber})`;
}

/**
 * The attachment name of `_l10n_ar_send_delivery_guide`
 * (stock_picking.py:151-158): `Remito - {guide number}.pdf`.
 */
export function deliveryGuideAttachmentName(guideNumber: string): string {
  return `Remito - ${guideNumber}.pdf`;
}
