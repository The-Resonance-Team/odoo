import { describe, expect, test } from 'bun:test';

import {
  applyTaskInsertDefaults,
  buildTaskCustomContent,
  planTaskCustomContentWrite,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_project/controllers/main.py:12-46
// Odoo case: odoo-old/addons/website_project/tests/test_project_portal_access.py:50-72
// (test_portal_task_submission).

describe('applyTaskInsertDefaults', () => {
  const base = {
    modelName: 'project.task',
    values: {} as Record<string, unknown>,
    visitorPartnerId: null as bigint | null,
  };

  test('a visitor partner overwrites an existing partner_id', () => {
    expect(
      applyTaskInsertDefaults({ ...base, values: { partner_id: 3n }, visitorPartnerId: 5n }),
    ).toEqual({ partner_id: 5n, user_ids: false });
  });

  test('without a visitor the existing values are kept', () => {
    expect(
      applyTaskInsertDefaults({ ...base, values: { partner_id: 3n, user_ids: [2n] } }),
    ).toEqual({ partner_id: 3n, user_ids: [2n] });
  });

  test('user_ids and partner_id default to False', () => {
    expect(applyTaskInsertDefaults(base)).toEqual({ user_ids: false, partner_id: false });
  });

  test('another model keeps its values untouched', () => {
    expect(
      applyTaskInsertDefaults({ ...base, modelName: 'crm.lead', values: { name: 'Lead' } }),
    ).toEqual({ name: 'Lead' });
  });

  test('the input values are not mutated', () => {
    const values = { partner_id: 3n };
    applyTaskInsertDefaults({ ...base, values, visitorPartnerId: 5n });
    expect(values).toEqual({ partner_id: 3n });
  });
});

describe('buildTaskCustomContent', () => {
  const descriptionField = { name: 'description', ttype: 'html' };

  test('the portal submission content matches the Odoo test description', () => {
    expect(
      buildTaskCustomContent({
        defaultField: descriptionField,
        defaultFieldData: 'Fix this',
        defaultFieldPlainText: 'Fix this',
        custom:
          'email_from : jean@michel.com\npartner_name : Not Jean Michel\npartner_company_name : foo',
      }),
    ).toEqual({
      text:
        '<p>Fix this</p><h4>Other Information</h4>Email : jean@michel.com\n' +
        'partner_name : Not Jean Michel\npartner_company_name : foo',
      markup: true,
    });
  });

  test('a non-description default field gets a capitalized h4 title', () => {
    expect(
      buildTaskCustomContent({
        defaultField: { name: 'partner_NAME', ttype: 'char' },
        defaultFieldData: 'x',
        defaultFieldPlainText: 'x',
        custom: '',
      }).text,
    ).toBe('<h4>Partner_name</h4><p>x</p>');
  });

  test('an empty default field value drops the default field content', () => {
    expect(
      buildTaskCustomContent({
        defaultField: descriptionField,
        defaultFieldData: '',
        defaultFieldPlainText: '',
        custom: '',
        meta: 'IP : 1.2.3.4',
      }),
    ).toEqual({ text: 'MetadataIP : 1.2.3.4', markup: false });
  });

  test('metadata is appended without a separator, as in the source', () => {
    expect(
      buildTaskCustomContent({
        defaultField: descriptionField,
        defaultFieldData: '',
        defaultFieldPlainText: '',
        custom: '',
        meta: 'IP : 1.2.3.4',
      }).text,
    ).toBe('MetadataIP : 1.2.3.4');
  });

  test('the custom text is escaped but the labels are trusted', () => {
    expect(
      buildTaskCustomContent({
        defaultField: descriptionField,
        defaultFieldData: '',
        defaultFieldPlainText: '',
        custom: '<b>bold</b>',
      }).text,
    ).toBe('<h4>Other Information</h4>&lt;b&gt;bold&lt;/b&gt;');
  });
});

describe('planTaskCustomContentWrite', () => {
  const base = {
    defaultField: { name: 'description', ttype: 'html' },
    defaultFieldData: 'Fix this',
    defaultFieldPlainText: 'Fix this',
    custom: '',
  };

  test('an HTML default field is nl2br-converted and logged', () => {
    const plan = planTaskCustomContentWrite({
      ...base,
      custom: 'email_from : jean@michel.com',
    });
    expect(plan).toEqual({
      fieldName: 'description',
      fieldType: 'html',
      content: '<p>Fix this</p><h4>Other Information</h4>Email : jean@michel.com',
      messageLog: {
        body: '<p>Fix this</p><h4>Other Information</h4>Email : jean@michel.com',
        messageType: 'comment',
      },
    });
  });

  test('the portal submission description matches the Odoo test', () => {
    const plan = planTaskCustomContentWrite({
      ...base,
      custom:
        'email_from : jean@michel.com\npartner_name : Not Jean Michel\npartner_company_name : foo',
    });
    expect(plan?.content).toBe(
      '<p>Fix this</p><h4>Other Information</h4>Email : jean@michel.com<br>\n' +
        'partner_name : Not Jean Michel<br>\npartner_company_name : foo',
    );
  });

  test('a non-HTML default field keeps its newlines', () => {
    const plan = planTaskCustomContentWrite({
      ...base,
      defaultField: { name: 'partner_name', ttype: 'char' },
      custom: 'a\nb',
    });
    expect(plan?.content).toBe(
      '<h4>Partner_name</h4><p>Fix this</p><h4>Other Information</h4>a\nb',
    );
  });

  test('an HTML default field turns newlines into br', () => {
    const plan = planTaskCustomContentWrite({ ...base, custom: 'a\nb' });
    expect(plan?.content).toBe('<p>Fix this</p><h4>Other Information</h4>a<br>\nb');
  });

  test('without a default field nothing is written or logged', () => {
    expect(planTaskCustomContentWrite({ ...base, defaultField: null })).toBeNull();
    expect(
      planTaskCustomContentWrite({ ...base, defaultField: { name: '', ttype: null } }),
    ).toBeNull();
  });
});
