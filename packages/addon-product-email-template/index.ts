// Public entry point: pure ports of Odoo 20 product_email_template
// behavior (the email plan of a posted customer invoice). Implementation lives
// in lib/ and is private (packages/README.md). docs/diff/product-email-template.md
// maps every method to ported, gap or out of scope.

export type {
  InvoiceEmailInput,
  InvoiceEmailPlan,
  InvoiceLineTemplate,
  TemplateEmailPost,
} from './lib/email-template';
export { COMMENT_SUBTYPE_XMLID, EMAIL_LAYOUT_XMLID, planInvoiceEmail } from './lib/email-template';
