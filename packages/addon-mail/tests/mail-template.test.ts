import { describe, expect, test } from 'bun:test';

import {
  applyDefaultGet,
  applyModelDefaults,
  checkAbstractModels,
  computeHasDynamicReports,
  computeMailTemplateDefaults,
  computeTemplateCategory,
  getDynamicFieldNames,
  isExpressionDefault,
  nonAbstractModelsDomain,
  searchTemplateCategoryDomain,
} from '@odoo/addon-mail';

// Odoo 20 source: odoo-old/addons/mail/models/mail_template.py.
// default_get: :25-29, _get_non_abstract_models_domain: :31-35,
// field defaults: :41, :55-60, :69-72, :86-91, :97-100,
// _compute_has_dynamic_reports: :114-123, _compute_template_category: :147-169,
// _onchange_model: :194-202,
// _search_template_category: :171-192, _check_abstract_models: :210-216,
// _get_dynamic_field_names: :245-258, _expression_is_default: :856-861.

describe('computeMailTemplateDefaults (mail_template.py fields)', () => {
  test('declared field defaults', () => {
    expect(computeMailTemplateDefaults()).toEqual({
      active: true,
      useDefaultTo: true,
      autoDelete: true,
      emailLayoutForceHeader: false,
      emailLayoutForceFooter: false,
      bodyHtmlRenderEngine: 'qweb',
      bodyHtmlRenderOptions: { post_process: true },
    });
  });
});

describe('applyDefaultGet (mail_template.py:25-29)', () => {
  const modelToId = new Map([['res.partner', 7n]]);

  test('a known model becomes model_id and is popped', () => {
    expect(applyDefaultGet({ model: 'res.partner', name: 'T' }, modelToId)).toEqual({
      name: 'T',
      model_id: 7n,
    });
  });

  test('an unknown model becomes an empty model_id', () => {
    expect(applyDefaultGet({ model: 'unknown.model' }, modelToId)).toEqual({ model_id: null });
  });

  test('a falsy or absent model leaves the values untouched', () => {
    expect(applyDefaultGet({ model: '' }, modelToId)).toEqual({ model: '' });
    expect(applyDefaultGet({}, modelToId)).toEqual({});
  });
});

describe('applyModelDefaults (mail_template.py:194-202)', () => {
  const templateFields = new Set(['email_from', 'email_to', 'subject']);

  test('model defaults override existing values and add new ones', () => {
    expect(
      applyModelDefaults({ email_from: 'old', subject: 'Hi' }, templateFields, {
        email_from: 'new',
        email_to: 'a@b.example',
      }),
    ).toEqual({ email_from: 'new', subject: 'Hi', email_to: 'a@b.example' });
  });

  test('no defaults leaves the values unchanged', () => {
    const values = { subject: 'Hi' };
    expect(applyModelDefaults(values, templateFields, null)).toEqual(values);
    expect(applyModelDefaults(values, templateFields, {})).toEqual(values);
    expect(applyModelDefaults(values, templateFields)).not.toBe(values);
  });

  test('a default for a field the template does not define raises KeyError', () => {
    expect(() => applyModelDefaults({}, templateFields, { lang: 'en_US' })).toThrow(
      'KeyError: lang',
    );
  });
});

describe('computeHasDynamicReports (mail_template.py:114-123)', () => {
  const counts = new Map([['crm.lead', 2]]);

  test('a model with report rows has dynamic reports', () => {
    expect(computeHasDynamicReports('crm.lead', counts)).toBe(true);
  });

  test('a model without report rows has none', () => {
    expect(computeHasDynamicReports('res.partner', counts)).toBe(false);
    expect(computeHasDynamicReports(null, counts)).toBe(false);
  });
});

describe('getDynamicFieldNames (mail_template.py:245-258)', () => {
  test('the ten rendered fields', () => {
    expect(getDynamicFieldNames()).toEqual(
      new Set([
        'body_html',
        'email_cc',
        'email_from',
        'email_to',
        'lang',
        'partner_cc',
        'partner_to',
        'reply_to',
        'scheduled_date',
        'subject',
      ]),
    );
  });
});

describe('checkAbstractModels (mail_template.py:210-216)', () => {
  const abstract = new Set(['mail.thread']);

  test('a concrete model passes', () => {
    expect(checkAbstractModels(['res.partner'], abstract)).toBeNull();
  });

  test('the first abstract model is an error', () => {
    expect(checkAbstractModels(['res.partner', 'mail.thread'], abstract)).toBe(
      'You may not define a template on an abstract model: mail.thread',
    );
  });

  test('empty model names are skipped', () => {
    expect(checkAbstractModels([null, undefined, ''], abstract)).toBeNull();
  });
});

describe('isExpressionDefault (mail_template.py:856-861)', () => {
  const defaults = { email_from: '{{ object.email }}', email_to: false };

  test('an equal source is a default', () => {
    expect(isExpressionDefault('{{ object.email }}', 'res.partner', 'email_from', defaults)).toBe(
      true,
    );
    expect(isExpressionDefault(false, 'res.partner', 'email_to', defaults)).toBe(true);
  });

  test('different values are not defaults, and empty is not False', () => {
    expect(isExpressionDefault('{{ object.name }}', 'res.partner', 'email_from', defaults)).toBe(
      false,
    );
    expect(isExpressionDefault('', 'res.partner', 'email_to', defaults)).toBe(false);
  });

  test('a missing model, field or default entry is never a default', () => {
    expect(isExpressionDefault('{{ x }}', null, 'email_from', defaults)).toBe(false);
    expect(isExpressionDefault('{{ x }}', 'res.partner', null, defaults)).toBe(false);
    expect(isExpressionDefault(false, 'res.partner', 'partner_to', defaults)).toBe(false);
    expect(isExpressionDefault('{{ x }}', 'res.partner', 'email_from')).toBe(false);
  });
});

describe('nonAbstractModelsDomain (mail_template.py:31-35)', () => {
  test('the model_id domain excludes abstract names', () => {
    expect(nonAbstractModelsDomain(['mail.thread', 'mail.activity.mixin'])).toEqual([
      ['model', 'not in', ['mail.thread', 'mail.activity.mixin']],
    ]);
  });
});

describe('computeTemplateCategory (mail_template.py:147-169)', () => {
  // The setup of TestSearchTemplateCategory (test_mail_template.py:677-725).
  test('inactive, xml-id and description combinations', () => {
    expect(
      computeTemplateCategory([
        { id: 1n, active: false, description: 'Archived' },
        { id: 2n, active: true, description: '', xmlIds: ['test_module.mail_template_2'] },
        { id: 3n, active: true, description: 'Custom' },
        { id: 4n, active: true, description: 'Base', xmlIds: ['test_module.mail_template_4'] },
        { id: 5n, active: true, description: 'Export', xmlIds: ['__export__.mail_template_5'] },
        { id: 6n, description: 'No active flag' },
      ]),
    ).toEqual(
      new Map([
        [1n, 'hidden_template'],
        [2n, 'hidden_template'],
        [3n, 'custom_template'],
        [4n, 'base_template'],
        [5n, 'custom_template'],
        [6n, 'custom_template'],
      ]),
    );
  });
});

describe('searchTemplateCategoryDomain (mail_template.py:171-192)', () => {
  const xmlIds = [10n, 11n];

  test('hidden only', () => {
    expect(searchTemplateCategoryDomain('in', ['hidden_template'], xmlIds)).toEqual([
      '|',
      ['active', '=', false],
      '&',
      ['description', '=', false],
      ['id', 'in', xmlIds],
    ]);
  });

  test('base only', () => {
    expect(searchTemplateCategoryDomain('in', ['base_template'], xmlIds)).toEqual([
      '&',
      '&',
      ['active', '=', true],
      ['description', '!=', false],
      ['id', 'in', xmlIds],
    ]);
  });

  test('custom only', () => {
    expect(searchTemplateCategoryDomain('in', ['custom_template'], xmlIds)).toEqual([
      '&',
      ['active', '=', true],
      ['id', 'not in', xmlIds],
    ]);
  });

  test('all three are OR-ed in hidden, base, custom order', () => {
    expect(
      searchTemplateCategoryDomain(
        'in',
        ['custom_template', 'hidden_template', 'base_template'],
        xmlIds,
      ),
    ).toEqual([
      '|',
      '|',
      '|',
      ['active', '=', false],
      '&',
      ['description', '=', false],
      ['id', 'in', xmlIds],
      '&',
      '&',
      ['active', '=', true],
      ['description', '!=', false],
      ['id', 'in', xmlIds],
      '&',
      ['active', '=', true],
      ['id', 'not in', xmlIds],
    ]);
  });

  test('no category is Domain.FALSE', () => {
    expect(searchTemplateCategoryDomain('in', [], xmlIds)).toEqual([[0, '=', 1]]);
  });

  test('another operator is NotImplemented', () => {
    expect(searchTemplateCategoryDomain('=', ['hidden_template'], xmlIds)).toBeNull();
    expect(searchTemplateCategoryDomain('not in', ['hidden_template'], xmlIds)).toBeNull();
  });
});
