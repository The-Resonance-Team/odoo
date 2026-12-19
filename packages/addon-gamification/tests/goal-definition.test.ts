import { describe, expect, test } from 'bun:test';

import {
  DOMAIN_TEMPLATE,
  buildFieldDomain,
  computeFullSuffix,
  isSumSupportedTtype,
  validateComputationMode,
} from '../index';

// Odoo 20 source: odoo-old/addons/gamification/models/gamification_goal_definition.py.

describe('validateComputationMode (gamification_goal_definition.py:66-82)', () => {
  test('only sum goals are checked', () => {
    expect(
      validateComputationMode([
        { name: 'Count', computationMode: 'count' },
        { name: 'Manual', computationMode: 'manually', field: { name: 'name', ttype: 'char' } },
      ]),
    ).toEqual([]);
  });

  test('a sum goal needs a field', () => {
    expect(validateComputationMode([{ name: 'Test Definition', computationMode: 'sum' }])).toEqual([
      { kind: 'missing_field', definitionName: 'Test Definition' },
    ]);
  });

  test('a sum goal needs a numeric field', () => {
    expect(
      validateComputationMode([
        {
          name: 'Test Definition',
          computationMode: 'sum',
          field: { name: 'name', ttype: 'char' },
        },
      ]),
    ).toEqual([
      {
        kind: 'non_numeric_field',
        definitionName: 'Test Definition',
        fieldName: 'name',
        ttype: 'char',
      },
    ]);
    for (const ttype of ['integer', 'float', 'monetary']) {
      expect(
        validateComputationMode([
          { name: 'Ok', computationMode: 'sum', field: { name: 'amount', ttype } },
        ]),
      ).toEqual([]);
    }
  });

  test('collects every error', () => {
    expect(
      validateComputationMode([
        { name: 'One', computationMode: 'sum' },
        { name: 'Two', computationMode: 'sum', field: { name: 'text', ttype: 'text' } },
      ]),
    ).toHaveLength(2);
  });
});

describe('computeFullSuffix (gamification_goal_definition.py:84-93)', () => {
  test('joins the currency symbol and the suffix', () => {
    expect(computeFullSuffix(true, 'points', '$')).toBe('$ points');
    expect(computeFullSuffix(true, false, '$')).toBe('$');
    expect(computeFullSuffix(false, 'points', '$')).toBe('points');
    expect(computeFullSuffix(false, false, '$')).toBe('');
  });

  test('falls back to the generic currency sign', () => {
    expect(computeFullSuffix(true, 'points', false)).toBe('¤ points');
    expect(computeFullSuffix(true, false, '')).toBe('¤');
  });
});

describe('field domain template (gamification_goal_definition.py:7, 46-52)', () => {
  test('builds the type-filtered domain', () => {
    expect(buildFieldDomain(['integer', 'float', 'monetary'])).toBe(
      "[('store', '=', True), '|', ('model_id', '=', model_id), ('model_id', 'in', model_inherited_ids), ('ttype', 'in', ('integer', 'float', 'monetary'))]",
    );
    expect(buildFieldDomain(['date', 'datetime'])).toBe(
      "[('store', '=', True), '|', ('model_id', '=', model_id), ('model_id', 'in', model_inherited_ids), ('ttype', 'in', ('date', 'datetime'))]",
    );
    expect(DOMAIN_TEMPLATE).toContain('%s');
  });

  test('sum supports numeric types only', () => {
    expect(isSumSupportedTtype('integer')).toBe(true);
    expect(isSumSupportedTtype('float')).toBe(true);
    expect(isSumSupportedTtype('monetary')).toBe(true);
    expect(isSumSupportedTtype('char')).toBe(false);
    expect(isSumSupportedTtype('many2one')).toBe(false);
  });
});
