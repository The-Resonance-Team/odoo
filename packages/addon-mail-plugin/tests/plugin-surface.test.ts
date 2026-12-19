import { describe, expect, test } from 'bun:test';

import {
  MAIL_PLUGIN_ALLOWED_MODELS,
  MAIL_PLUGIN_TRANSLATION_MODULES,
  isMailPluginModelAllowed,
  mailModelsAccessWhitelist,
  mergeTranslations,
  planRecordRedirect,
  translationModulesWhitelist,
} from '@odoo/addon-mail-plugin';

// Odoo 20 source: addons/mail_plugin/controllers/mail_plugin.py.
// redirect_to_record :74-78, _mail_models_access_whitelist :225-227,
// _translation_modules_whitelist :229-234, _prepare_translations :236-246.

describe('model access whitelist (mail_plugin.py:225-227)', () => {
  test('res.partner is allowed for read and write alike', () => {
    expect(MAIL_PLUGIN_ALLOWED_MODELS).toEqual(['res.partner']);
    expect(mailModelsAccessWhitelist('read')).toEqual(['res.partner']);
    expect(mailModelsAccessWhitelist('write')).toEqual(['res.partner']);
    expect(isMailPluginModelAllowed('res.partner', 'write')).toBe(true);
    expect(isMailPluginModelAllowed('res.users', 'read')).toBe(false);
  });
});

describe('planRecordRedirect (redirect_to_record, mail_plugin.py:74-78)', () => {
  test('a whitelisted model redirects to the record', () => {
    expect(planRecordRedirect({ model: 'res.partner', recordId: 42 })).toEqual({
      kind: 'redirect',
      model: 'res.partner',
      recordId: 42,
    });
  });

  test('another model is forbidden', () => {
    expect(planRecordRedirect({ model: 'res.users', recordId: 42 })).toEqual({
      kind: 'forbidden',
      model: 'res.users',
    });
  });

  test('an explicit whitelist replaces the default', () => {
    expect(
      planRecordRedirect({ model: 'res.users', recordId: 42, allowedModels: ['res.users'] }),
    ).toEqual({ kind: 'redirect', model: 'res.users', recordId: 42 });
  });
});

describe('translation whitelist and merge (mail_plugin.py:229-246)', () => {
  test('the base module is the only translated addon', () => {
    expect(MAIL_PLUGIN_TRANSLATION_MODULES).toEqual(['mail_plugin']);
    expect(translationModulesWhitelist()).toEqual(['mail_plugin']);
  });

  test('messages of the whitelisted modules are merged by id', () => {
    expect(
      mergeTranslations(
        {
          mail_plugin: {
            messages: [
              { id: 'first', string: 'First' },
              { id: 'shared', string: 'From plugin' },
            ],
          },
          other: { messages: [{ id: 'shared', string: 'From other' }] },
        },
        ['mail_plugin'],
      ),
    ).toEqual({ first: 'First', shared: 'From plugin' });
  });

  test('a missing module or message list contributes nothing', () => {
    expect(mergeTranslations({}, ['mail_plugin', 'missing'])).toEqual({});
    expect(mergeTranslations({ mail_plugin: {} }, ['mail_plugin'])).toEqual({});
  });

  test('later modules win and every module in the list is read', () => {
    expect(
      mergeTranslations(
        {
          mail_plugin: { messages: [{ id: 'shared', string: 'plugin' }] },
          crm: { messages: [{ id: 'shared', string: 'crm' }] },
        },
        ['mail_plugin', 'crm'],
      ),
    ).toEqual({ shared: 'crm' });
  });
});
