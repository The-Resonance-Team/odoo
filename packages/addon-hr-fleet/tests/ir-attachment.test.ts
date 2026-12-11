import { describe, expect, test } from 'bun:test';

import { computeAttachmentPreview } from '../index';

// Odoo 20 source: odoo-old/addons/hr_fleet/models/ir_attachment.py:9-14
// (action_preview_attachment). No Odoo test covers it.

describe('computeAttachmentPreview (action_preview_attachment, :9-14)', () => {
  test('the attachment content opens in a new window', () => {
    expect(computeAttachmentPreview(42n, 'contract.pdf')).toEqual({
      type: 'ir.actions.act_url',
      url: '/web/content/42/contract.pdf',
      target: 'new',
    });
  });

  test('a missing name renders like Python str(False)', () => {
    expect(computeAttachmentPreview(42n, null).url).toBe('/web/content/42/False');
  });
});
