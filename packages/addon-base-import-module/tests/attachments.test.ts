import { describe, expect, test } from 'bun:test';

import {
  attachmentXmlId,
  clocExcludeAttachmentXmlId,
  clocExcludeXmlId,
  isTranslationPoFile,
  poLanguage,
  staticAttachmentValues,
  staticFileUrl,
  translationAttachmentValues,
  translationAttachmentXmlId,
} from '../index';

// Odoo 20 source: addons/base_import_module/models/ir_module.py:286-329.
describe('static file attachments (ir_module.py:286-311)', () => {
  test('the url is /{module}/{path}', () => {
    expect(staticFileUrl('foo', 'static/src/css/style.css')).toBe('/foo/static/src/css/style.css');
  });

  test('values mirror the Odoo attachment record', () => {
    expect(staticAttachmentValues('foo', 'static/src/css/style.css')).toEqual({
      name: 'style.css',
      url: '/foo/static/src/css/style.css',
      resModel: 'ir.ui.view',
      type: 'binary',
      public: true,
    });
  });

  test('xmlids replace dots and spaces', () => {
    // tests/test_cloc.py::test_count_attachment_imported_module id_names
    expect(attachmentXmlId('/test_imported_module/static/src/js/test_js')).toBe(
      'attachment_/test_imported_module/static/src/js/test_js',
    );
    expect(attachmentXmlId('/foo/static/a b.js')).toBe('attachment_/foo/static/a_b_js');
    expect(clocExcludeAttachmentXmlId('/foo/static/a.js')).toBe(
      'cloc_exclude_attachment_/foo/static/a_js',
    );
    expect(clocExcludeXmlId('web.assets_backend./foo/a.js')).toBe('web_assets_backend_/foo/a_js');
  });
});

describe('translation attachments (ir_module.py:314-329)', () => {
  test('values mirror the Odoo attachment record', () => {
    expect(translationAttachmentValues('bar', 'fr')).toEqual({
      name: 'bar_fr.po',
      url: '/bar/i18n/fr.po',
      resModel: 'ir.module.module',
      type: 'binary',
    });
  });

  test('xmlids replace dots and spaces', () => {
    expect(translationAttachmentXmlId('bar', 'fr')).toBe('attachment_bar_fr');
    expect(translationAttachmentXmlId('my.module', 'es_419')).toBe('attachment_my_module_es_419');
  });

  test('only .po i18n entries are translation files', () => {
    expect(isTranslationPoFile('fr.po')).toBe(true);
    expect(isTranslationPoFile('fr.txt')).toBe(false);
    expect(poLanguage('fr.po')).toBe('fr');
    expect(poLanguage('es_419.po')).toBe('es_419');
    expect(poLanguage('fr.po.txt')).toBeNull();
  });
});
