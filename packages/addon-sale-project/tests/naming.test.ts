import { describe, expect, test } from 'bun:test';

import {
  computeBaseProjectName,
  computeCreateProjectDefaultName,
  computeGeneratedProjectName,
  computeSaleLineShortName,
  computeTaskName,
  computeTaskTitleAndDescription,
  computeWizardProjectName,
} from '../index';

// Odoo 20 source: sale_project/models/sale_order_line.py:199-244, :251-275,
// sale_project/wizard/project_template_create_wizard.py:63-91 and
// sale_project/models/sale_order.py:182-217.
// Odoo cases: test_sale_project.py::test_sale_order_with_project_task
// asserts the task names ("SO - Description" in a global project, the single
// description alone in a generated project) and test_create_project_on_fly
// uses the "order - partner" base.

const product = {
  displayName: 'Service Ordered, create task in new project',
  defaultCode: 'SERV-ORDERED3',
  name: 'Service Ordered, create task in new project',
};

describe('project and task names', () => {
  test('the base project name includes the client reference only when set', () => {
    expect(computeBaseProjectName(null, 'S0001', 'Mur en béton')).toBe('S0001 - Mur en béton');
    expect(computeBaseProjectName('PO-9', 'S0001', 'Mur en béton')).toBe(
      'PO-9 - S0001 - Mur en béton',
    );
  });

  test('a template name wins over the single-line short name', () => {
    expect(computeGeneratedProjectName('S0001 - P', 'Template', 'short')).toBe(
      'S0001 - P - Template',
    );
    expect(computeGeneratedProjectName('S0001 - P', null, 'short')).toBe('S0001 - P - short');
    expect(computeGeneratedProjectName('S0001 - P', null, null)).toBe('S0001 - P');
  });

  test('the create-project default name is order - commercial company', () => {
    expect(computeCreateProjectDefaultName('S0001', 'Acme')).toBe('S0001 - Acme');
  });
});

describe('sale line short name (sale_order_line.py:221-231)', () => {
  test('a single remaining part is the short name', () => {
    expect(computeSaleLineShortName('Description for new project task.', product)).toEqual({
      name: 'Description for new project task.',
      description: null,
    });
  });

  test('the product display name is dropped from the first line', () => {
    expect(computeSaleLineShortName(`${product.displayName}\nExtra detail`, product)).toEqual({
      name: 'Extra detail',
      description: null,
    });
  });

  test('several parts fall back to the product and keep the description', () => {
    expect(computeSaleLineShortName('first\nsecond', product)).toEqual({
      name: '[SERV-ORDERED3] Service Ordered, create task in new project',
      description: 'first<br/>second',
    });
  });

  test('a product without a default code uses its name', () => {
    expect(computeSaleLineShortName('only', { ...product, defaultCode: null })).toEqual({
      name: 'only',
      description: null,
    });
    expect(
      computeSaleLineShortName(product.displayName, { ...product, defaultCode: null }),
    ).toEqual({
      name: 'Service Ordered, create task in new project',
      description: '',
    });
  });
});

describe('task title and description (sale_order_line.py:258-265)', () => {
  test('a single non-empty line is the title with no description', () => {
    expect(
      computeTaskTitleAndDescription('Description for global task.', product.displayName),
    ).toEqual({ title: 'Description for global task.', description: '' });
  });

  test('several lines use the product display name and the joined parts', () => {
    expect(computeTaskTitleAndDescription('first\nsecond', product.displayName)).toEqual({
      title: product.displayName,
      description: 'first<br/>second',
    });
  });

  test('an empty name has an empty description, not an empty first line', () => {
    expect(computeTaskTitleAndDescription(null, product.displayName)).toEqual({
      title: product.displayName,
      description: '',
    });
  });

  test('the task name is prefixed by the order unless the project has a sale line', () => {
    expect(computeTaskName(true, 'S0001', 'Title')).toBe('Title');
    expect(computeTaskName(false, 'S0001', 'Title')).toBe('S0001 - Title');
    expect(computeTaskName(false, null, 'Title')).toBe(' - Title');
  });
});

describe('wizard project name (wizard:63-91)', () => {
  test('a template is appended to the sale order name', () => {
    expect(
      computeWizardProjectName({
        soName: 'S0001',
        templateName: 'Template',
        singleLine: true,
        productTemplateName: 'Other',
        saleLineShortName: 'short',
      }),
    ).toBe('S0001 - Template');
  });

  test('a single line uses the product template name or the short name', () => {
    const base = {
      soName: 'S0001',
      templateName: null,
      singleLine: true,
      saleLineShortName: 'short',
    };
    expect(computeWizardProjectName({ ...base, productTemplateName: 'Project template' })).toBe(
      'S0001 - Project template',
    );
    expect(computeWizardProjectName({ ...base, productTemplateName: null })).toBe('S0001 - short');
  });

  test('several lines keep the sale order name', () => {
    expect(
      computeWizardProjectName({
        soName: 'S0001',
        templateName: null,
        singleLine: false,
        productTemplateName: null,
        saleLineShortName: null,
      }),
    ).toBe('S0001');
  });
});
