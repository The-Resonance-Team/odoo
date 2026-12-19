import { describe, expect, test } from 'bun:test';
import {
  WEBSITE_FORM_BLACKLISTED_DEFAULT,
  findWebsiteFormFieldUsage,
  formatFieldInUseError,
  planFormbuilderWhitelist,
} from '@odoo/addon-website-form';

// Source: odoo-old/addons/website/models/website_form.py:172-266 and the view
// fixture of odoo-old/addons/website/tests/test_website_form_editor.py:140-160.
describe('website_form_blacklisted default', () => {
  test('fields are blacklisted unless whitelisted', () => {
    expect(WEBSITE_FORM_BLACKLISTED_DEFAULT).toBe(true);
  });
});

describe('planFormbuilderWhitelist', () => {
  test('refuses an empty list or a user without the designer group', () => {
    expect(
      planFormbuilderWhitelist({
        model: 'res.partner',
        fields: [],
        hasDesignerGroup: true,
        existingFields: [],
      }),
    ).toEqual({ status: 'refused' });
    expect(
      planFormbuilderWhitelist({
        model: 'res.partner',
        fields: ['name'],
        hasDesignerGroup: false,
        existingFields: ['name'],
      }),
    ).toEqual({ status: 'refused' });
  });

  test('whitelists existing fields', () => {
    expect(
      planFormbuilderWhitelist({
        model: 'res.partner',
        fields: ['name', 'email'],
        hasDesignerGroup: true,
        existingFields: ['name', 'email', 'phone'],
      }),
    ).toEqual({ status: 'whitelisted', model: 'res.partner', fields: ['name', 'email'] });
  });

  test('raises the Odoo ValueError for unknown fields', () => {
    expect(() =>
      planFormbuilderWhitelist({
        model: 'res.partner',
        fields: ['name', 'nope'],
        hasDesignerGroup: true,
        existingFields: ['name'],
      }),
    ).toThrow("Unable to whitelist field(s) ['nope'] for model 'res.partner'.");
  });
});

describe('findWebsiteFormFieldUsage', () => {
  const arch = `
    <template id="test_form_template_for_deletion">
      <form action="/website/form/" data-model_name="res.partner">
        <label for="my_input">Test Input</label>
        <input type="text" name="x_test_field" id="my_input"/>
        <button type="submit">Submit</button>
      </form>
    </template>
  `;

  test('finds a field referenced by a form', () => {
    expect(
      findWebsiteFormFieldUsage(
        [{ displayName: 'Test Form', arch }],
        [{ model: 'res.partner', field: 'x_test_field' }],
      ),
    ).toEqual({ model: 'res.partner', field: 'x_test_field', view: 'Test Form' });
  });

  test('ignores fields outside a form or under another model', () => {
    expect(
      findWebsiteFormFieldUsage(
        [{ displayName: 'Test Form', arch }],
        [{ model: 'res.partner', field: 'missing_field' }],
      ),
    ).toBeNull();
    expect(
      findWebsiteFormFieldUsage(
        [{ displayName: 'Test Form', arch }],
        [{ model: 'crm.lead', field: 'x_test_field' }],
      ),
    ).toBeNull();
    expect(
      findWebsiteFormFieldUsage(
        [{ displayName: 'Test Form', arch: '<input name="x_test_field"/>' }],
        [{ model: 'res.partner', field: 'x_test_field' }],
      ),
    ).toBeNull();
  });

  test('keeps an outer form model in scope for nested markup', () => {
    const nested = `
      <form data-model_name="res.partner">
        <div>
          <form>
            <input name="x_test_field"/>
          </form>
        </div>
      </form>
    `;
    expect(
      findWebsiteFormFieldUsage(
        [{ displayName: 'Nested', arch: nested }],
        [{ model: 'res.partner', field: 'x_test_field' }],
      ),
    ).toEqual({ model: 'res.partner', field: 'x_test_field', view: 'Nested' });
  });

  test('respects quotes and comments', () => {
    const tricky = `
      <!-- <form data-model_name="res.partner"><input name="x_test_field"/></form> -->
      <form data-model_name="res.partner">
        <input data-help="a > b" name="x_test_field"/>
      </form>
    `;
    expect(
      findWebsiteFormFieldUsage(
        [{ displayName: 'Tricky', arch: tricky }],
        [{ model: 'res.partner', field: 'x_test_field' }],
      ),
    ).toEqual({ model: 'res.partner', field: 'x_test_field', view: 'Tricky' });
  });

  test('decodes entities in attribute values', () => {
    const entityArch = '<form data-model_name="res.partner"><input name="x&amp;y"/></form>';
    expect(
      findWebsiteFormFieldUsage(
        [{ displayName: 'Entities', arch: entityArch }],
        [{ model: 'res.partner', field: 'x&y' }],
      ),
    ).toEqual({ model: 'res.partner', field: 'x&y', view: 'Entities' });
  });
});

describe('formatFieldInUseError', () => {
  test('matches the Odoo ValidationError text', () => {
    expect(
      formatFieldInUseError({
        model: 'res.partner',
        field: 'x_test_field',
        view: 'Test Form',
      }),
    ).toBe(
      "The field 'x_test_field' cannot be deleted because it is referenced in a website view.\nModel: res.partner\nView: Test Form",
    );
  });
});
