import { describe, expect, test } from 'bun:test';

import {
  appendCrmLeadAccess,
  appendCrmMailPluginTranslations,
  CRM_LEAD_MODEL,
  CRM_MAIL_PLUGIN_MODULE,
} from '../index';

// Odoo 20 source: odoo-old/addons/crm_mail_plugin/controllers/mail_plugin.py
//   _mail_models_access_whitelist :76-80
//   _translation_modules_whitelist :82-86

describe('appendCrmLeadAccess (:76-80)', () => {
  test('with access crm.lead is appended to the parent list', () => {
    expect(appendCrmLeadAccess(['res.partner'], true)).toEqual(['res.partner', CRM_LEAD_MODEL]);
    expect(CRM_LEAD_MODEL).toBe('crm.lead');
  });

  test('without access the parent list is returned unchanged', () => {
    const models = ['res.partner'];
    expect(appendCrmLeadAccess(models, false)).toEqual(['res.partner']);
    expect(models).toEqual(['res.partner']);
  });
});

describe('appendCrmMailPluginTranslations (:82-86)', () => {
  test('with create access the addon module is appended', () => {
    expect(appendCrmMailPluginTranslations(['mail_plugin'], true)).toEqual([
      'mail_plugin',
      CRM_MAIL_PLUGIN_MODULE,
    ]);
    expect(CRM_MAIL_PLUGIN_MODULE).toBe('crm_mail_plugin');
  });

  test('without create access the parent list is returned unchanged', () => {
    const modules = ['mail_plugin'];
    expect(appendCrmMailPluginTranslations(modules, false)).toEqual(['mail_plugin']);
    expect(modules).toEqual(['mail_plugin']);
  });
});
