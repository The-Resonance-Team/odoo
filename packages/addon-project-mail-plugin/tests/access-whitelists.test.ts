import { describe, expect, test } from 'bun:test';

import { extendMailModelsWhitelist, extendTranslationModulesWhitelist } from '../index';

// Odoo 20 source: odoo-old/addons/project_mail_plugin/controllers/mail_plugin.py
//   _mail_models_access_whitelist :129-135, _translation_modules_whitelist :137-141.

describe('extendMailModelsWhitelist (:129-135)', () => {
  test('no access keeps the parent list in a new array', () => {
    const base = ['res.partner'];
    const result = extendMailModelsWhitelist(base, { project: false, task: false });
    expect(result).toEqual(['res.partner']);
    expect(result).not.toBe(base);
  });

  test('project.project comes before project.task', () => {
    expect(extendMailModelsWhitelist(['res.partner'], { project: true, task: true })).toEqual([
      'res.partner',
      'project.project',
      'project.task',
    ]);
  });

  test('each model follows its own access', () => {
    expect(extendMailModelsWhitelist([], { project: false, task: true })).toEqual(['project.task']);
    expect(extendMailModelsWhitelist([], { project: true, task: false })).toEqual([
      'project.project',
    ]);
  });
});

describe('extendTranslationModulesWhitelist (:137-141)', () => {
  test('the module is translated only with task create access', () => {
    expect(extendTranslationModulesWhitelist(['mail_plugin'], false)).toEqual(['mail_plugin']);
    expect(extendTranslationModulesWhitelist(['mail_plugin'], true)).toEqual([
      'mail_plugin',
      'project_mail_plugin',
    ]);
  });

  test('the parent list is not mutated', () => {
    const base = ['mail_plugin'];
    const result = extendTranslationModulesWhitelist(base, true);
    expect(base).toEqual(['mail_plugin']);
    expect(result).not.toBe(base);
  });
});
