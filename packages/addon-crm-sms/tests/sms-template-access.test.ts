import { describe, expect, test } from 'bun:test';

import {
  buildCrmSmsTemplateAccessDomain,
  CRM_SMS_TEMPLATE_MODELS,
  isCrmSmsTemplateTargetModel,
} from '../index';

// Odoo 20 source: odoo-old/addons/crm_sms/security/ir.access.csv:3
// "[('model_id.model', 'in', ('crm.lead', 'res.partner'))]".

describe('CRM_SMS_TEMPLATE_MODELS (record rule domain values, :3)', () => {
  test('leads and partners, in Odoo order', () => {
    expect(CRM_SMS_TEMPLATE_MODELS).toEqual(['crm.lead', 'res.partner']);
  });
});

describe('buildCrmSmsTemplateAccessDomain (record rule domain, :3)', () => {
  test('the model_id.model in the two models leaf', () => {
    expect(buildCrmSmsTemplateAccessDomain()).toEqual([
      ['model_id.model', 'in', ['crm.lead', 'res.partner']],
    ]);
  });

  test('a fresh domain each call', () => {
    const first = buildCrmSmsTemplateAccessDomain();
    const second = buildCrmSmsTemplateAccessDomain();
    expect(first).toEqual(second);
    expect(first).not.toBe(second);
  });
});

describe('isCrmSmsTemplateTargetModel (record rule match, :3)', () => {
  test('the two allowed models', () => {
    expect(isCrmSmsTemplateTargetModel('crm.lead')).toBe(true);
    expect(isCrmSmsTemplateTargetModel('res.partner')).toBe(true);
  });

  test('other or unset models do not match', () => {
    expect(isCrmSmsTemplateTargetModel('res.users')).toBe(false);
    expect(isCrmSmsTemplateTargetModel('')).toBe(false);
    expect(isCrmSmsTemplateTargetModel(null)).toBe(false);
    expect(isCrmSmsTemplateTargetModel(undefined)).toBe(false);
  });
});
