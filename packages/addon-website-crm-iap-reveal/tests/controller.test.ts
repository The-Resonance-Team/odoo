import { describe, expect, test } from 'bun:test';

import { computeRevealIpFormPatch } from '../index';

describe('website form reveal hook (controllers/website_form.py:13-21)', () => {
  test('injects reveal_ip for crm.lead posts', () => {
    expect(computeRevealIpFormPatch({ modelName: 'crm.lead', remoteAddr: '203.0.113.9' })).toEqual({
      reveal_ip: '203.0.113.9',
    });
  });

  test('keeps falsy remote addr behavior (Odoo sets unconditionally)', () => {
    expect(computeRevealIpFormPatch({ modelName: 'crm.lead', remoteAddr: null })).toEqual({
      reveal_ip: null,
    });
  });

  test('does nothing for non-lead forms', () => {
    expect(
      computeRevealIpFormPatch({ modelName: 'res.partner', remoteAddr: '1.1.1.1' }),
    ).toBeNull();
  });
});
