// Pure port of Odoo 20 `product_email_template` account.move behavior
// (`models/account_move.py`): the email plan a posted customer invoice
// produces. Posting, mail rendering and the product field storage stay out.
//
// Sources:
//   odoo-old/addons/product_email_template/models/account_move.py:9-29
//   odoo-old/addons/product_email_template/models/product.py:13-16

import type { MoveType } from '@odoo/addon-account';

/** `mail.mt_comment`, the subtype of the posted message (`account_move.py:15`). */
export const COMMENT_SUBTYPE_XMLID = 'mail.mt_comment';

/** `mail.mail_notification_light`, the email layout of the posted message (`:20`). */
export const EMAIL_LAYOUT_XMLID = 'mail.mail_notification_light';

/** One invoice line's product. */
export interface InvoiceLineTemplate {
  /** `line.product_id.email_template_id.id`; null when the product has none. */
  readonly emailTemplateId: number | null;
}

export interface InvoiceEmailInput {
  readonly moveType: MoveType;
  readonly invoiceLines: readonly InvoiceLineTemplate[];
  /** `env.su`: sending mail in sudo was meant for it being sent from the superuser. */
  readonly isSuperUser: boolean;
}

export interface TemplateEmailPost {
  readonly templateId: number;
  readonly emailLayoutXmlid: string;
  readonly subtypeXmlid: string;
}

export interface InvoiceEmailPlan {
  /** `self.with_user(SUPERUSER_ID)` when the environment is in sudo mode. */
  readonly sendAsSuperUser: boolean;
  readonly posts: readonly TemplateEmailPost[];
}

/**
 * `invoice_validate_send_email` (`account_move.py:9-23`): only customer
 * invoices are mailed, and each line whose product has a template posts one
 * message (a template repeated on two lines posts twice).
 */
export function planInvoiceEmail(input: InvoiceEmailInput): InvoiceEmailPlan {
  const sendAsSuperUser = input.isSuperUser;
  if (input.moveType !== 'out_invoice') return { sendAsSuperUser, posts: [] };
  const posts: TemplateEmailPost[] = [];
  for (const line of input.invoiceLines) {
    if (!line.emailTemplateId) continue;
    posts.push({
      templateId: line.emailTemplateId,
      emailLayoutXmlid: EMAIL_LAYOUT_XMLID,
      subtypeXmlid: COMMENT_SUBTYPE_XMLID,
    });
  }
  return { sendAsSuperUser, posts };
}
