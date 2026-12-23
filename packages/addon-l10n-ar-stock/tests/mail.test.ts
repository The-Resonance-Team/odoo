import { describe, expect, test } from 'bun:test';

import {
  DELIVERY_GUIDE_CRON_XMLID,
  DELIVERY_GUIDE_REPORT_XMLID,
  DELIVERY_GUIDE_TEMPLATE_XMLID,
  deliveryGuideAttachmentName,
  deliveryGuideMailSubject,
} from '@odoo/addon-l10n-ar-stock';

describe('delivery guide mail values', () => {
  test('the template subject', () => {
    expect(
      deliveryGuideMailSubject({ companyName: 'Argentine Company', guideNumber: '00001-00000001' }),
    ).toBe('Argentine Company Document (Ref 00001-00000001)');
  });

  test('the attachment name', () => {
    expect(deliveryGuideAttachmentName('00001-00000001')).toBe('Remito - 00001-00000001.pdf');
  });

  test('the data references', () => {
    expect(DELIVERY_GUIDE_TEMPLATE_XMLID).toBe(
      'l10n_ar_stock.email_template_ar_remitos_delivery_guide',
    );
    expect(DELIVERY_GUIDE_REPORT_XMLID).toBe('l10n_ar_stock.action_delivery_guide_report_pdf');
    expect(DELIVERY_GUIDE_CRON_XMLID).toBe('l10n_ar_stock.ir_cron_l10n_ar_send_delivery_guide');
  });
});
