import { describe, expect, test } from 'bun:test';

import {
  applySmsTemplateDefaultGet,
  checkSmsTemplateAccessRight,
  computeSmsTemplateRenderModel,
  hasUnsafeSmsTemplateBody,
  isRenderingRestricted,
  isSmsTemplateRenderingRestricted,
  SMS_TEMPLATE_UNRESTRICTED_RENDERING,
} from '../index';

// Odoo 20 source: odoo-old/addons/sms/models/sms_template.py:12-37 and
// odoo-old/addons/mail/models/mail_render_mixin.py:292-298, :323-329,
// :331-337. Odoo test cases: odoo-old/addons/sms/tests/test_sms_template.py
// test_sms_template_rendering_restricted (:74-96),
// test_sms_template_rendering_unrestricted (:98-116) and the access rights
// tests (:39-72); the body cases follow tests/test_sms_template.xml.

describe('_unrestricted_rendering and _is_restricted (sms_template.py:12, mail_render_mixin.py:292-298)', () => {
  const restrictedUser = {
    bypassRestrictedRendering: false,
    isAdmin: false,
    hasTemplateEditorGroup: false,
  };

  test('an SMS template is never restricted', () => {
    expect(SMS_TEMPLATE_UNRESTRICTED_RENDERING).toBe(true);
    expect(isSmsTemplateRenderingRestricted(restrictedUser)).toBe(false);
  });

  test('the generic decision would restrict that user', () => {
    expect(isRenderingRestricted({ ...restrictedUser, unrestrictedRendering: false })).toBe(true);
  });

  test('admin, editor group and the bypass context lift the restriction', () => {
    const base = { unrestrictedRendering: false, bypassRestrictedRendering: false };
    expect(isRenderingRestricted({ ...base, isAdmin: true, hasTemplateEditorGroup: false })).toBe(
      false,
    );
    expect(isRenderingRestricted({ ...base, isAdmin: false, hasTemplateEditorGroup: true })).toBe(
      false,
    );
    expect(
      isRenderingRestricted({
        ...base,
        bypassRestrictedRendering: true,
        isAdmin: false,
        hasTemplateEditorGroup: false,
      }),
    ).toBe(false);
  });
});

describe('applySmsTemplateDefaultGet (default_get, :14-19)', () => {
  const modelIdByModel = new Map([['res.partner', 7n]]);

  test('resolves model_id from model when model_id was requested', () => {
    expect(
      applySmsTemplateDefaultGet({ model: 'res.partner' }, ['model_id'], modelIdByModel),
    ).toEqual({
      model: 'res.partner',
      model_id: 7n,
    });
  });

  test('does nothing when model_id was not requested', () => {
    // Unlike mail.template.default_get, the source checks the requested fields.
    expect(applySmsTemplateDefaultGet({ model: 'res.partner' }, ['name'], modelIdByModel)).toEqual({
      model: 'res.partner',
    });
  });

  test('an existing model_id is kept', () => {
    expect(
      applySmsTemplateDefaultGet(
        { model: 'res.partner', model_id: 3n },
        ['model_id'],
        modelIdByModel,
      ),
    ).toEqual({ model: 'res.partner', model_id: 3n });
  });

  test('an unknown model resolves to null, like the empty recordset id', () => {
    expect(applySmsTemplateDefaultGet({ model: 'nope' }, ['model_id'], modelIdByModel)).toEqual({
      model: 'nope',
      model_id: null,
    });
  });

  test('no model leaves the values untouched', () => {
    expect(applySmsTemplateDefaultGet({}, ['model_id'], modelIdByModel)).toEqual({});
  });
});

describe('computeSmsTemplateRenderModel (_compute_render_model, :34-37)', () => {
  test('render_model is the template model, empty when there is none', () => {
    expect(
      computeSmsTemplateRenderModel([
        { id: 1n, model: 'res.partner' },
        { id: 2n, model: null },
      ]),
    ).toEqual(
      new Map([
        [1n, 'res.partner'],
        [2n, null],
      ]),
    );
  });
});

describe('hasUnsafeSmsTemplateBody (mail_render_mixin.py:323-329)', () => {
  const allowed = (expression: string, model: string): boolean =>
    model === 'res.partner' && expression.startsWith('object.');

  test('an allowed expression is safe', () => {
    expect(hasUnsafeSmsTemplateBody('Dear {{ object.name }}', 'res.partner', allowed)).toBe(false);
  });

  test('a disallowed expression is unsafe', () => {
    expect(hasUnsafeSmsTemplateBody('{{ 4 + 9 }}', 'res.partner', allowed)).toBe(true);
  });

  test('an empty body is safe', () => {
    expect(hasUnsafeSmsTemplateBody('', null, allowed)).toBe(false);
    expect(hasUnsafeSmsTemplateBody(null, 'res.partner', allowed)).toBe(false);
  });

  test('without a model every non-empty expression is unsafe', () => {
    expect(hasUnsafeSmsTemplateBody('{{ object.name }}', null, allowed)).toBe(true);
  });
});

describe('checkSmsTemplateAccessRight (_check_access_right_dynamic_template, mail_render_mixin.py:331-337)', () => {
  const groupName = 'Mail Template Editor';

  test('a superuser is allowed', () => {
    expect(
      checkSmsTemplateAccessRight({
        su: true,
        hasTemplateEditorGroup: false,
        hasUnsafeExpression: true,
        groupName,
      }),
    ).toBeNull();
  });

  test('a template editor is allowed', () => {
    expect(
      checkSmsTemplateAccessRight({
        su: false,
        hasTemplateEditorGroup: true,
        hasUnsafeExpression: true,
        groupName,
      }),
    ).toBeNull();
  });

  test('a safe template is allowed to anyone', () => {
    expect(
      checkSmsTemplateAccessRight({
        su: false,
        hasTemplateEditorGroup: false,
        hasUnsafeExpression: false,
        groupName,
      }),
    ).toBeNull();
  });

  test('an unsafe template needs the editor group', () => {
    expect(
      checkSmsTemplateAccessRight({
        su: false,
        hasTemplateEditorGroup: false,
        hasUnsafeExpression: true,
        groupName,
      }),
    ).toBe(
      'Only members of Mail Template Editor group are allowed to edit templates containing sensible placeholders',
    );
  });
});
