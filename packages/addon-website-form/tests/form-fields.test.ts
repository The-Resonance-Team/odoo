import { describe, expect, test } from 'bun:test';
import {
  FieldConfigurationError,
  MAGIC_COLUMNS,
  checkFieldsExist,
  getAuthorizedFields,
  getCompatibleFormModels,
  getFormWritableFields,
} from '@odoo/addon-website-form';

// Source: odoo-old/addons/website/models/website_form.py:45-166.
describe('getFormWritableFields', () => {
  test('keeps authorized fields that are not blacklisted', () => {
    const result = getFormWritableFields({
      modelName: 'res.partner',
      authorizedFields: {
        name: { type: 'char' },
        email: { type: 'char' },
        secret: { type: 'char' },
      },
      blacklistedFields: ['secret'],
    });
    expect(Object.keys(result)).toEqual(['name', 'email']);
  });

  test('mail.mail ignores the blacklist and uses the fixed set', () => {
    const result = getFormWritableFields({
      modelName: 'mail.mail',
      authorizedFields: {
        email_to: { type: 'char' },
        subject: { type: 'char' },
        name: { type: 'char' },
      },
      blacklistedFields: ['email_to', 'subject', 'name'],
    });
    expect(Object.keys(result)).toEqual(['email_to', 'subject']);
  });

  test('keeps a property pseudo-field whose origin field is included', () => {
    const result = getFormWritableFields({
      modelName: 'mail.mail',
      authorizedFields: {
        tag: { type: 'char', _property: { field: 'email_to' } },
        other: { type: 'char', _property: { field: 'name' } },
      },
    });
    expect(Object.keys(result)).toEqual(['tag']);
  });
});

describe('getAuthorizedFields', () => {
  test('drops inherited fields', () => {
    const result = getAuthorizedFields(
      'res.partner',
      { parent_id: { type: 'many2one' }, name: { type: 'char' } },
      { inheritedFields: ['parent_id'] },
    );
    expect(Object.keys(result)).toEqual(['name']);
  });

  test('unrequires fields that have a default value', () => {
    const result = getAuthorizedFields(
      'res.partner',
      { name: { type: 'char', required: true }, email: { type: 'char', required: true } },
      { defaultValues: ['name'] },
    );
    expect(result.name.required).toBe(false);
    expect(result.email.required).toBe(true);
  });

  test('removes magic columns, readonly fields and non-form types', () => {
    const result = getAuthorizedFields('res.partner', {
      id: { type: 'integer' },
      create_date: { type: 'datetime' },
      code: { type: 'char', readonly: true },
      data: { type: 'json' },
      ref: { type: 'reference' },
      ref_id: { type: 'many2one_reference' },
      name: { type: 'char' },
      date: { type: 'date' },
    });
    expect(Object.keys(result)).toEqual(['name', 'date']);
    expect(MAGIC_COLUMNS).toEqual(['id', 'create_uid', 'create_date', 'write_uid', 'write_date']);
  });

  test('removes string domains but keeps list domains', () => {
    const result = getAuthorizedFields('res.partner', {
      dynamic: { type: 'many2one', domain: "[('a', '=', b)]" },
      fixed: { type: 'many2one', domain: [['a', '=', 1]] },
    });
    expect(result.dynamic.domain).toBeUndefined();
    expect(result.fixed.domain).toEqual([['a', '=', 1]]);
  });

  test('attaches the website language translation', () => {
    const result = getAuthorizedFields(
      'res.partner',
      { name: { type: 'char', selection: [['a', 'A']] } },
      { additionalLangFields: { name: { string: 'Nom', selection: [['a', 'A2']] } } },
    );
    expect(result.name.string_in_website_lang).toBe('Nom');
    expect(result.name.selection).toEqual([['a', 'A2']]);
  });

  test('expands properties into pseudo-fields', () => {
    const result = getAuthorizedFields(
      'project.task',
      {
        task_properties: {
          type: 'properties',
          definition_record: 'project_id',
          definition_record_field: 'task_properties_definition',
        },
        project_id: { type: 'many2one', relation: 'project.project' },
        name: { type: 'char' },
      },
      {
        propertyOrigins: { project_id: '7' },
        property: {
          getDefinitionRecord: (relation, id) =>
            relation === 'project.project' && id === 7
              ? {
                  task_properties_definition: [
                    { name: 'color', type: 'char' },
                    { name: 'sep', type: 'separator' },
                    { name: 'partner', type: 'many2one' },
                    { name: 'tags', type: 'tags' },
                    { name: 'stage', type: 'selection' },
                    { name: 'ok', type: 'many2one', comodel: 'res.partner' },
                    {
                      name: 'choice',
                      type: 'selection',
                      selection: [['a', 'A']],
                      domain: "[('a', '=', 1)]",
                    },
                  ],
                }
              : null,
          normalizePropertyDomain: () => [['a', '=', 1]],
        },
      },
    );
    expect(Object.keys(result).sort()).toEqual(['choice', 'color', 'name', 'ok', 'project_id']);
    expect(result.color._property).toEqual({ field: 'task_properties' });
    expect(result.color.required).toBe(false);
    expect(result.choice.domain).toEqual([['a', '=', 1]]);
    expect(result.task_properties).toBeUndefined();
  });

  test('ignores a malformed definition record id', () => {
    const result = getAuthorizedFields(
      'project.task',
      {
        task_properties: {
          type: 'properties',
          definition_record: 'project_id',
          definition_record_field: 'task_properties_definition',
        },
        project_id: { type: 'many2one', relation: 'project.project' },
      },
      {
        propertyOrigins: { project_id: 'abc' },
        property: { getDefinitionRecord: () => ({ task_properties_definition: [] }) },
      },
    );
    expect(Object.keys(result)).toEqual(['project_id']);
  });

  test('uses base definitions without a definition record origin', () => {
    const result = getAuthorizedFields(
      'res.partner',
      { prop: { type: 'properties' } },
      {
        propertyOrigins: {},
        property: {
          getBasePropertyDefinitions: (model, field) =>
            model === 'res.partner' && field === 'prop' ? [{ name: 'x', type: 'char' }] : null,
        },
      },
    );
    expect(Object.keys(result)).toEqual(['x']);
    expect(result.x._property).toEqual({ field: 'prop' });
  });

  test('skips a string property domain when no normalizer is given', () => {
    const result = getAuthorizedFields(
      'res.partner',
      { prop: { type: 'properties' } },
      {
        propertyOrigins: {},
        property: {
          getBasePropertyDefinitions: () => [
            { name: 'x', type: 'char', domain: "[('a', '=', 1)]" },
          ],
        },
      },
    );
    expect(result.x).toBeUndefined();
  });

  test('does not expand properties without hidden form inputs', () => {
    const result = getAuthorizedFields('res.partner', { prop: { type: 'properties' } });
    expect(Object.keys(result)).toEqual([]);
  });
});

describe('getCompatibleFormModels', () => {
  const models = [
    {
      id: 1,
      model: 'crm.lead',
      name: 'Lead',
      website_form_label: 'Send an e-mail',
      website_form_key: 'crm',
      extra: 'dropped',
    },
  ];

  test('returns nothing without the restricted editor group', () => {
    expect(getCompatibleFormModels(models, false)).toEqual([]);
  });

  test('returns only the five read keys with the group', () => {
    expect(getCompatibleFormModels(models, true)).toEqual([
      {
        id: 1,
        model: 'crm.lead',
        name: 'Lead',
        website_form_label: 'Send an e-mail',
        website_form_key: 'crm',
      },
    ]);
  });
});

describe('checkFieldsExist', () => {
  test('raises the Odoo ValueError text for unknown fields', () => {
    expect(() => checkFieldsExist('res.partner', ['a', 'b'], ['a'])).toThrow(
      "Unable to whitelist field(s) ['b'] for model 'res.partner'.",
    );
    expect(() => checkFieldsExist('res.partner', ['a'], ['a'])).not.toThrow();
    expect(() => checkFieldsExist('res.partner', ['x'], [])).toThrow(FieldConfigurationError);
  });
});
