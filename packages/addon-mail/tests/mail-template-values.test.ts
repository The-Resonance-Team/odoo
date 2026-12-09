import { describe, expect, test } from 'bun:test';

import {
  classifyTemplatePerLang,
  collectTemplatePartnerIds,
  computeMailTemplateDefaults,
  convertTemplatePartnerFields,
  generateTemplateStaticValues,
  parsePartnerListIds,
  planTemplateRender,
  resolveFieldRendering,
  validateTemplateRender,
} from '@odoo/addon-mail';

// Odoo 20 source: odoo-old/addons/mail/models/mail_template.py and
// mail_render_mixin.py. partner_to/partner_cc: mail_template.py:514-529,
// static values: :555-586, render plan: :588-676, partner list:
// :678-699, lang: mail_render_mixin.py:755-804, field engine/options:
// :865-871, render checks: :691-753.

describe('parsePartnerListIds (mail_template.py:678-699)', () => {
  // test_mail_template.py TestMailTemplate.test_mail_template_parse_partner_list_ids.
  const cases: [string, bigint[]][] = [
    ['1', [1n]],
    ['1,2,3', [1n, 2n, 3n]],
    ['1, 2,  3', [1n, 2n, 3n]],
    ['[1, 2, 3]', [1n, 2n, 3n]],
    ['(1, 2, 3)', [1n, 2n, 3n]],
    ['1,[],2,"3"', [1n, 2n, 3n]],
    ['(1, "wrong", 2, "partner_name", "3")', [1n, 2n, 3n]],
    ['res.partner(1, 2, 3)', [2n]],
  ];

  for (const [input, expected] of cases) {
    test(`${input} -> ${expected.join(',')}`, () => {
      expect(parsePartnerListIds(input)).toEqual(expected);
    });
  }

  test('empty input and zero ids', () => {
    expect(parsePartnerListIds()).toEqual([]);
    expect(parsePartnerListIds('')).toEqual([]);
    expect(parsePartnerListIds('0')).toEqual([]);
    expect(parsePartnerListIds('-1')).toEqual([-1n]);
    expect(parsePartnerListIds('1.9')).toEqual([1n]);
  });
});

describe('collectTemplatePartnerIds (mail_template.py:514-520)', () => {
  test('every parsed partner_to and partner_cc id, deduplicated', () => {
    const results = new Map([
      [1n, { partner_to: '1, 2', partner_cc: '3' }],
      [2n, { partner_to: '[2, 4]' }],
    ]);
    expect(collectTemplatePartnerIds(results)).toEqual(new Set([1n, 2n, 3n, 4n]));
  });
});

describe('convertTemplatePartnerFields (mail_template.py:521-529)', () => {
  const existing = new Set([1n, 3n]);

  test('parsed ids are intersected with existing partners and appended', () => {
    const converted = convertTemplatePartnerFields(
      { partner_to: '1,2', partner_cc: '3', partner_ids: [5n], subject: 'Hi' },
      existing,
    );
    expect(converted.partnerIds).toEqual([5n, 1n]);
    expect(converted.partnerCcIds).toEqual([3n]);
    expect(converted.values).toMatchObject({
      partner_ids: [5n, 1n],
      partner_cc_ids: [3n],
      subject: 'Hi',
    });
    expect(converted.values.partner_to).toBeUndefined();
    expect(converted.values.partner_cc).toBeUndefined();
  });

  test('a non-existing partner is dropped', () => {
    expect(convertTemplatePartnerFields({ partner_to: '2' }, existing).partnerIds).toEqual([]);
  });

  test('an empty value adds nothing', () => {
    expect(convertTemplatePartnerFields({ partner_to: '' }, existing).partnerIds).toEqual([]);
    expect(convertTemplatePartnerFields({}, existing).partnerCcIds).toEqual([]);
  });
});

describe('generateTemplateStaticValues (mail_template.py:555-586)', () => {
  const template = {
    autoDelete: false,
    emailLayoutXmlid: 'mail.layout',
    mailServerId: 4n,
    model: 'res.partner',
  };
  const allFields = new Set([
    'auto_delete',
    'email_layout_xmlid',
    'mail_server_id',
    'model',
    'res_id',
  ]);

  test('requested static values for every record id', () => {
    const results = generateTemplateStaticValues(template, [1n, 0n], allFields);
    expect(results.get(1n)).toEqual({
      auto_delete: false,
      email_layout_xmlid: 'mail.layout',
      mail_server_id: 4n,
      model: 'res.partner',
      res_id: 1n,
    });
    expect(results.get(0n)).toEqual({
      auto_delete: false,
      email_layout_xmlid: 'mail.layout',
      mail_server_id: 4n,
      model: 'res.partner',
      res_id: null,
    });
  });

  test('only requested fields are written', () => {
    expect(
      generateTemplateStaticValues({ autoDelete: true }, [1n], new Set(['auto_delete'])),
    ).toEqual(new Map([[1n, { auto_delete: true }]]));
  });

  test('unset values are empty', () => {
    expect(generateTemplateStaticValues({}, [1n], new Set(['mail_server_id']))).toEqual(
      new Map([[1n, { mail_server_id: null }]]),
    );
  });

  test('existing render results are copied, never mutated', () => {
    const existing = new Map([[1n, { subject: 'Hi' }]]);
    const merged = generateTemplateStaticValues(
      { model: 'res.partner' },
      [1n],
      new Set(['model']),
      existing,
    );
    expect(merged.get(1n)).toEqual({ subject: 'Hi', model: 'res.partner' });
    expect(existing.get(1n)).toEqual({ subject: 'Hi' });
    expect(merged.get(1n)).not.toBe(existing.get(1n));
  });
});

describe('planTemplateRender (mail_template.py:588-676)', () => {
  test('subject and body_html are rendered generically', () => {
    expect(planTemplateRender(['subject', 'body_html'])).toEqual({
      renderedFields: ['subject', 'body_html'],
      renderRecipients: false,
      renderScheduledDate: false,
      renderAttachments: false,
      staticFields: [],
    });
  });

  test('specific fields are dispatched to their generators', () => {
    const plan = planTemplateRender([
      'subject',
      'email_to',
      'partner_cc',
      'scheduled_date',
      'attachment_ids',
      'auto_delete',
      'model',
      'res_id',
      'report_template_ids',
      'email_layout_xmlid',
      'mail_server_id',
      'unknown_field',
    ]);
    expect(plan.renderedFields).toEqual(['subject', 'unknown_field']);
    expect(plan.renderRecipients).toBe(true);
    expect(plan.renderScheduledDate).toBe(true);
    expect(plan.renderAttachments).toBe(true);
    expect(plan.staticFields).toEqual([
      'auto_delete',
      'email_layout_xmlid',
      'mail_server_id',
      'model',
      'res_id',
    ]);
  });
});

describe('classifyTemplatePerLang (mail_render_mixin.py:755-804)', () => {
  const langs = new Map([
    [1n, 'en_US'],
    [2n, 'fr_FR'],
    [3n, 'en_US'],
  ]);

  test('ids are grouped by record lang, keeping the input order', () => {
    expect(classifyTemplatePerLang([1n, 2n, 3n], langs)).toEqual(
      new Map([
        ['en_US', [1n, 3n]],
        ['fr_FR', [2n]],
      ]),
    );
  });

  test('a preview lang takes every id', () => {
    expect(classifyTemplatePerLang([1n, 2n], langs, 'de_DE')).toEqual(
      new Map([['de_DE', [1n, 2n]]]),
    );
  });

  test('a falsy lang or record id groups under the empty string', () => {
    expect(classifyTemplatePerLang([1n], new Map([[1n, null]]))).toEqual(new Map([['', [1n]]]));
    expect(classifyTemplatePerLang([null, 1n], langs)).toEqual(
      new Map([
        ['', [null]],
        ['en_US', [1n]],
      ]),
    );
  });
});

describe('subject and body assembly (mail_render_mixin.py:806-884)', () => {
  const defaults = computeMailTemplateDefaults();
  const bodyConfig = {
    renderEngine: defaults.bodyHtmlRenderEngine,
    renderOptions: defaults.bodyHtmlRenderOptions,
  };

  test('subject has no field config, so it renders inline_template', () => {
    expect(resolveFieldRendering(null)).toEqual({ engine: 'inline_template', options: {} });
  });

  test('body_html renders with qweb and post-processing', () => {
    expect(resolveFieldRendering(bodyConfig)).toEqual({
      engine: 'qweb',
      options: { post_process: true },
    });
  });

  test('the field engine wins over the requested engine', () => {
    expect(resolveFieldRendering(bodyConfig, 'inline_template').engine).toBe('qweb');
  });

  test('requested options override field options', () => {
    expect(resolveFieldRendering(bodyConfig, 'qweb', { post_process: false }).options).toEqual({
      post_process: false,
    });
    expect(resolveFieldRendering(bodyConfig, 'qweb', { preserve_comments: true }).options).toEqual({
      post_process: true,
      preserve_comments: true,
    });
  });
});

describe('validateTemplateRender (mail_render_mixin.py:691-753)', () => {
  test('supported engines and options are valid', () => {
    expect(validateTemplateRender('inline_template')).toEqual({
      valid: true,
      engine: 'inline_template',
      options: {},
    });
    expect(validateTemplateRender('qweb', { post_process: true }).valid).toBe(true);
    expect(validateTemplateRender('qweb_view').valid).toBe(true);
  });

  test('an unsupported engine is rejected', () => {
    expect(validateTemplateRender('email')).toEqual({
      valid: false,
      message:
        'Template rendering supports only inline_template, qweb, or qweb_view (view or raw); received email instead.',
    });
  });

  test('unsupported options are rejected, sorted', () => {
    expect(validateTemplateRender('qweb', { foo: true, bar: true })).toEqual({
      valid: false,
      message: 'Those values are not supported as options when rendering: bar, foo',
    });
  });
});
