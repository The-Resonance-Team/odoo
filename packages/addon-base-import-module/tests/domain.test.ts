import { describe, expect, test } from 'bun:test';

import { domainAsksForIndustries } from '../index';

// Odoo 20 source: addons/base_import_module/models/ir_module.py:713-725.
describe('domainAsksForIndustries (ir_module.py:713-725)', () => {
  test('an empty or unrelated domain does not ask for industries', () => {
    expect(domainAsksForIndustries([])).toBe(false);
    expect(domainAsksForIndustries([{ fieldExpr: 'name', operator: '=', value: 'x' }])).toBe(false);
  });

  test('module_type = industries asks for industries', () => {
    expect(
      domainAsksForIndustries([{ fieldExpr: 'module_type', operator: '=', value: 'industries' }]),
    ).toBe(true);
    expect(
      domainAsksForIndustries([{ fieldExpr: 'module_type', operator: '=', value: 'official' }]),
    ).toBe(false);
  });

  test('module_type in a single value asks for industries', () => {
    expect(
      domainAsksForIndustries([
        { fieldExpr: 'module_type', operator: 'in', value: ['industries'] },
      ]),
    ).toBe(true);
    expect(
      domainAsksForIndustries([{ fieldExpr: 'module_type', operator: 'in', value: ['official'] }]),
    ).toBe(false);
  });

  test('other module_type operators are unsupported', () => {
    expect(() =>
      domainAsksForIndustries([{ fieldExpr: 'module_type', operator: '!=', value: 'industries' }]),
    ).toThrow('Unsupported domain condition');
    expect(() =>
      domainAsksForIndustries([
        { fieldExpr: 'module_type', operator: 'in', value: ['industries', 'official'] },
      ]),
    ).toThrow('Unsupported domain condition');
  });

  test('a later matching condition wins over earlier unrelated ones', () => {
    expect(
      domainAsksForIndustries([
        { fieldExpr: 'name', operator: '=', value: 'x' },
        { fieldExpr: 'module_type', operator: '=', value: 'industries' },
      ]),
    ).toBe(true);
  });
});
