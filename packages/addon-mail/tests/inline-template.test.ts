import { describe, expect, test } from 'bun:test';

import {
  buildExpression,
  convertInlineTemplateToQWeb,
  hasUnsafeInlineTemplateExpression,
  parseInlineTemplate,
  renderInlineTemplateForIds,
  renderInlineTemplateRegex,
} from '@odoo/addon-mail';

// Odoo 20 source: odoo-old/odoo/tools/rendering_tools.py and
// odoo-old/addons/mail/models/mail_render_mixin.py.
// parse_inline_template: rendering_tools.py:39-54, render_res_ids:
// mail_render_mixin.py:46-58, _build_expression: :83-103,
// _has_unsafe_expression_template_inline_template: :323-329,
// _render_template_inline_template_regex: :639-657.

// Odoo's test record is a res.partner named Alice with an empty contact name
// (test_mail_render.py TestRegexRendering.test_inline_regex_rendering).
const PARTNER = { name: 'Alice', contact_name: '', lang: 'en_US' };

describe('parseInlineTemplate (rendering_tools.py:39-54)', () => {
  test('a placeholder between literals', () => {
    expect(parseInlineTemplate('Hello {{ object.name }}!')).toEqual([
      { literal: 'Hello ', expression: 'object.name', defaultValue: '' },
      { literal: '!', expression: '', defaultValue: '' },
    ]);
  });

  test('the expression is stripped, the default is not', () => {
    expect(parseInlineTemplate('{{object.contact_name ||| Default}}')).toEqual([
      { literal: '', expression: 'object.contact_name', defaultValue: 'Default' },
    ]);
    expect(parseInlineTemplate('{{ object.contact_name ||| Default }}')[0].defaultValue).toBe(
      'Default ',
    );
  });

  test('no trailing empty literal is emitted', () => {
    expect(parseInlineTemplate('{{object.name}}')).toHaveLength(1);
  });

  test('text without placeholders is one literal', () => {
    expect(parseInlineTemplate('plain text')).toEqual([
      { literal: 'plain text', expression: '', defaultValue: '' },
    ]);
    expect(parseInlineTemplate('')).toEqual([]);
  });

  test('an empty placeholder is not a match', () => {
    expect(parseInlineTemplate('{{}}')).toEqual([
      { literal: '{{}}', expression: '', defaultValue: '' },
    ]);
  });
});

describe('renderInlineTemplateRegex (mail_render_mixin.py:639-657)', () => {
  const render = (template: string, record: Record<string, unknown> = PARTNER): string =>
    renderInlineTemplateRegex(parseInlineTemplate(template), record);

  test('placeholder substitution with a partner record', () => {
    expect(render('{{object.name}}')).toBe('Alice');
    expect(render('Hi {{ object.name }}!')).toBe('Hi Alice!');
  });

  test('a missing placeholder renders its default, empty by default', () => {
    expect(render('{{object.contact_name}}')).toBe('');
    expect(render('{{object.contact_name ||| Default}}')).toBe('Default');
    expect(render('{{object.unknown_field ||| Fallback}}')).toBe('Fallback');
  });

  test('a present value wins over the default', () => {
    expect(render('{{object.name ||| Default}}')).toBe('Alice');
  });

  test('a falsy value uses the default like Python or', () => {
    expect(render('{{object.count ||| none}}', { count: 0 })).toBe('none');
    expect(render('{{object.count}}', { count: 0 })).toBe('');
    expect(render('{{object.flag}}', { flag: true })).toBe('True');
  });

  test('nested fields resolve through the record and its partner', () => {
    const invoice = { name: 'INV/1', partner_id: { name: 'Bob', lang: 'fr_FR' } };
    expect(render('{{object.partner_id.name}}', invoice)).toBe('Bob');
    expect(render('{{object.partner_id.lang ||| en_US}}', invoice)).toBe('fr_FR');
    expect(render('{{object.partner_id.name}}', { partner_id: null })).toBe('');
  });

  test('a non-whitelisted expression is rejected', () => {
    expect(() =>
      renderInlineTemplateRegex(parseInlineTemplate('{{object.env}}'), PARTNER, {
        allowedExpressions: new Set(['object.name']),
      }),
    ).toThrow(SyntaxError);
  });
});

describe('renderInlineTemplateForIds (mail_render_mixin.py:46-58)', () => {
  const instructions = parseInlineTemplate('{{object.name ||| Anon}}');

  test('each truthy id renders its record once', () => {
    const records = new Map([
      [1n, { name: 'Alice' }],
      [2n, { name: 'Bob' }],
    ]);
    expect(renderInlineTemplateForIds(instructions, [1n, 2n, 1n], records)).toEqual(
      new Map<bigint | null, string>([
        [1n, 'Alice'],
        [2n, 'Bob'],
      ]),
    );
  });

  test('falsy ids share the empty record rendering under null', () => {
    const result = renderInlineTemplateForIds(
      instructions,
      [1n, null, 0n],
      new Map([[1n, { name: 'Alice' }]]),
    );
    expect(result.get(1n)).toBe('Alice');
    expect(result.get(null)).toBe('Anon');
    expect(result.size).toBe(2);
  });

  test('no empty record is rendered without a falsy id', () => {
    const result = renderInlineTemplateForIds(
      instructions,
      [1n],
      new Map([[1n, { name: 'Alice' }]]),
    );
    expect(result.has(null)).toBe(false);
  });

  test('a truthy id without a record reads as an empty record', () => {
    expect(renderInlineTemplateForIds(instructions, [9n], new Map()).get(9n)).toBe('Anon');
  });
});

describe('convertInlineTemplateToQWeb (rendering_tools.py:56-64)', () => {
  // The preview of TestMailRender.test_prepend_preview_inline_template_to_qweb.
  test('a placeholder becomes a t-out tag and the text is escaped', () => {
    expect(convertInlineTemplateToQWeb('foo{{"false" if 1 > 2 else "true"}}bar')).toBe(
      'foo<t t-out="&#34;false&#34; if 1 &gt; 2 else &#34;true&#34;"></t>bar',
    );
  });

  test('literals are escaped like markupsafe escapes format and join arguments', () => {
    expect(convertInlineTemplateToQWeb('<p>Hi {{ object.name }}</p>')).toBe(
      '&lt;p&gt;Hi <t t-out="object.name"></t>&lt;/p&gt;',
    );
    expect(convertInlineTemplateToQWeb('<p>hi</p>')).toBe('&lt;p&gt;hi&lt;/p&gt;');
  });

  test('the default value is kept inside the tag', () => {
    expect(convertInlineTemplateToQWeb('{{ object.contact_name ||| Default}}')).toBe(
      '<t t-out="object.contact_name">Default</t>',
    );
  });

  test('empty input converts to nothing', () => {
    expect(convertInlineTemplateToQWeb('')).toBe('');
    expect(convertInlineTemplateToQWeb(null)).toBe('');
  });
});

describe('buildExpression (mail_render_mixin.py:83-103)', () => {
  test('a field builds the placeholder', () => {
    expect(buildExpression('name')).toBe('{{ object.name }}');
  });

  test('a sub field is appended', () => {
    expect(buildExpression('partner_id', 'name')).toBe('{{ object.partner_id.name }}');
  });

  test('a null value becomes the default part', () => {
    expect(buildExpression('name', null, 'Untitled')).toBe('{{ object.name ||| Untitled }}');
    expect(buildExpression('partner_id', 'name', 'Untitled')).toBe(
      '{{ object.partner_id.name ||| Untitled }}',
    );
  });

  test('no field builds nothing', () => {
    expect(buildExpression()).toBe('');
    expect(buildExpression(null, 'name', 'Untitled')).toBe('');
  });
});

describe('hasUnsafeInlineTemplateExpression (mail_render_mixin.py:323-329)', () => {
  const allowed = (expression: string): boolean =>
    ['object.name', 'object.contact_name'].includes(expression);

  test('whitelisted expressions are safe', () => {
    expect(hasUnsafeInlineTemplateExpression('{{object.name}}', 'res.partner', allowed)).toBe(
      false,
    );
  });

  test('any other expression is unsafe', () => {
    expect(hasUnsafeInlineTemplateExpression('{{1+1}}', 'res.partner', allowed)).toBe(true);
    expect(
      hasUnsafeInlineTemplateExpression('{{object.name}} {{1+1}}', 'res.partner', allowed),
    ).toBe(true);
  });

  test('without a model every expression is unsafe', () => {
    expect(hasUnsafeInlineTemplateExpression('{{object.name}}', null, allowed)).toBe(true);
  });

  test('plain text is safe', () => {
    expect(hasUnsafeInlineTemplateExpression('Hello', 'res.partner', allowed)).toBe(false);
    expect(hasUnsafeInlineTemplateExpression('', null, allowed)).toBe(false);
  });
});
