import { describe, expect, test } from 'bun:test';

import { COMMENT_SUBTYPE_XMLID, EMAIL_LAYOUT_XMLID, planInvoiceEmail } from '../index';

// Odoo source cases: odoo-old/addons/product_email_template/tests/test_account_move.py
// (test_send_product_template_email_on_invoice_post, test_send_as_system_when_sudo).

describe('planInvoiceEmail', () => {
  test('one post per invoice line with a product template, in line order', () => {
    const plan = planInvoiceEmail({
      moveType: 'out_invoice',
      isSuperUser: false,
      invoiceLines: [
        { emailTemplateId: null },
        { emailTemplateId: 12 },
        { emailTemplateId: 12 },
        { emailTemplateId: 7 },
      ],
    });
    expect(plan.sendAsSuperUser).toBe(false);
    expect(plan.posts).toEqual([
      {
        templateId: 12,
        emailLayoutXmlid: 'mail.mail_notification_light',
        subtypeXmlid: 'mail.mt_comment',
      },
      {
        templateId: 12,
        emailLayoutXmlid: 'mail.mail_notification_light',
        subtypeXmlid: 'mail.mt_comment',
      },
      {
        templateId: 7,
        emailLayoutXmlid: 'mail.mail_notification_light',
        subtypeXmlid: 'mail.mt_comment',
      },
    ]);
  });

  test('only a customer invoice posts (account_move.py:13)', () => {
    const otherMoveTypes = [
      'in_invoice',
      'out_refund',
      'in_refund',
      'entry',
      'out_receipt',
      'in_receipt',
    ] as const;
    for (const moveType of otherMoveTypes) {
      const plan = planInvoiceEmail({
        moveType,
        isSuperUser: false,
        invoiceLines: [{ emailTemplateId: 3 }],
      });
      expect(plan.posts).toEqual([]);
    }
  });

  test('sudo sends as the superuser (account_move.py:10-12)', () => {
    expect(
      planInvoiceEmail({ moveType: 'out_invoice', isSuperUser: true, invoiceLines: [] })
        .sendAsSuperUser,
    ).toBe(true);
    expect(
      planInvoiceEmail({ moveType: 'out_invoice', isSuperUser: false, invoiceLines: [] })
        .sendAsSuperUser,
    ).toBe(false);
  });

  test('no line with a template means no post', () => {
    expect(
      planInvoiceEmail({
        moveType: 'out_invoice',
        isSuperUser: false,
        invoiceLines: [{ emailTemplateId: null }, { emailTemplateId: null }],
      }).posts,
    ).toEqual([]);
  });

  test('the xmlids are Odoo mail data', () => {
    expect(COMMENT_SUBTYPE_XMLID).toBe('mail.mt_comment');
    expect(EMAIL_LAYOUT_XMLID).toBe('mail.mail_notification_light');
  });
});
