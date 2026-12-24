import { describe, expect, test } from 'bun:test';

import { computeComposeMailStaticValues } from '../index';

// Odoo 20 source: odoo-old/addons/mail_tracking/wizard/mail_compose_message.py:
// _prepare_mail_values_static:13-18.

describe('computeComposeMailStaticValues', () => {
  test('propagates template and view ids', () => {
    expect(computeComposeMailStaticValues({ templateId: 3, sourceViewId: 4 })).toEqual({
      source_template_id: 3,
      source_view_id: 4,
    });
  });

  test('an empty recordset id is kept as null', () => {
    expect(computeComposeMailStaticValues({ templateId: null, sourceViewId: null })).toEqual({
      source_template_id: null,
      source_view_id: null,
    });
  });
});
