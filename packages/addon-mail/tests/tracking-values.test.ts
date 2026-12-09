import { describe, expect, test } from 'bun:test';

import { computeTrackingValuesDomain } from '../index';
import type { TrackingDomainExpression } from '../index';

// Odoo 20 source: odoo-old/addons/mail/models/mail_message.py:1072-1103
// (_get_tracking_values_domain). The port returns the logical Domain tree:
// one OR group whose members are ilike conditions, AND float ranges and
// integer equalities.

const BASE_FIELDS = [
  'old_value_char',
  'new_value_char',
  'old_value_text',
  'new_value_text',
  'old_value_datetime',
  'new_value_datetime',
  'field_id.name',
  'field_id.field_description',
] as const;

function operands(domain: TrackingDomainExpression): readonly TrackingDomainExpression[] {
  if (domain.op === 'condition') {
    throw new Error('expected a group');
  }
  return domain.operands;
}

describe('computeTrackingValuesDomain', () => {
  test('a text term searches the eight character, text, datetime and field fields', () => {
    const domain = computeTrackingValuesDomain('hello');
    expect(domain.op).toBe('or');
    expect(operands(domain)).toEqual(
      BASE_FIELDS.map((field) => ({
        op: 'condition',
        field,
        operator: 'ilike',
        value: 'hello',
      })),
    );
  });

  test('an empty term still builds the eight ilike conditions', () => {
    const domain = computeTrackingValuesDomain('');
    expect(operands(domain)).toHaveLength(8);
    expect(operands(domain)[0]).toEqual({
      op: 'condition',
      field: 'old_value_char',
      operator: 'ilike',
      value: '',
    });
  });

  test('an integer term adds float ranges and integer equalities', () => {
    const domain = computeTrackingValuesDomain('42');
    expect(operands(domain)).toHaveLength(12);
    expect(operands(domain).slice(8, 10)).toEqual([
      {
        op: 'and',
        operands: [
          { op: 'condition', field: 'old_value_float', operator: '>=', value: 42 - 1e-9 },
          { op: 'condition', field: 'old_value_float', operator: '<=', value: 42 + 1e-9 },
        ],
      },
      {
        op: 'and',
        operands: [
          { op: 'condition', field: 'new_value_float', operator: '>=', value: 42 - 1e-9 },
          { op: 'condition', field: 'new_value_float', operator: '<=', value: 42 + 1e-9 },
        ],
      },
    ]);
    expect(operands(domain).slice(10)).toEqual([
      { op: 'condition', field: 'old_value_integer', operator: '=', value: 42 },
      { op: 'condition', field: 'new_value_integer', operator: '=', value: 42 },
    ]);
  });

  test('a decimal term adds float ranges only', () => {
    expect(operands(computeTrackingValuesDomain('42.5'))).toHaveLength(10);
    expect(operands(computeTrackingValuesDomain('42.5')).slice(8)).toEqual([
      {
        op: 'and',
        operands: [
          { op: 'condition', field: 'old_value_float', operator: '>=', value: 42.5 - 1e-9 },
          { op: 'condition', field: 'old_value_float', operator: '<=', value: 42.5 + 1e-9 },
        ],
      },
      {
        op: 'and',
        operands: [
          { op: 'condition', field: 'new_value_float', operator: '>=', value: 42.5 - 1e-9 },
          { op: 'condition', field: 'new_value_float', operator: '<=', value: 42.5 + 1e-9 },
        ],
      },
    ]);
  });

  test('zero is falsey in Python: no numeric conditions', () => {
    expect(operands(computeTrackingValuesDomain('0'))).toHaveLength(8);
    expect(operands(computeTrackingValuesDomain('0.0'))).toHaveLength(8);
    expect(operands(computeTrackingValuesDomain('-0'))).toHaveLength(8);
  });

  test('a negative integer term keeps its sign', () => {
    const domain = computeTrackingValuesDomain('-3');
    expect(operands(domain).slice(10)).toEqual([
      { op: 'condition', field: 'old_value_integer', operator: '=', value: -3 },
      { op: 'condition', field: 'new_value_integer', operator: '=', value: -3 },
    ]);
  });

  test('an exponent term is integral when its value is', () => {
    const domain = computeTrackingValuesDomain('1e3');
    expect(operands(domain).slice(10)).toEqual([
      { op: 'condition', field: 'old_value_integer', operator: '=', value: 1000 },
      { op: 'condition', field: 'new_value_integer', operator: '=', value: 1000 },
    ]);
  });

  test('surrounding spaces parse as a number but stay in the ilike value', () => {
    const domain = computeTrackingValuesDomain(' 42 ');
    expect(operands(domain)).toHaveLength(12);
    expect(operands(domain)[0]).toEqual({
      op: 'condition',
      field: 'old_value_char',
      operator: 'ilike',
      value: ' 42 ',
    });
  });

  test('digit underscores are accepted like Python float()', () => {
    expect(operands(computeTrackingValuesDomain('1_000')).slice(10)).toEqual([
      { op: 'condition', field: 'old_value_integer', operator: '=', value: 1000 },
      { op: 'condition', field: 'new_value_integer', operator: '=', value: 1000 },
    ]);
  });

  test('NaN is truthy in Python even though it is falsy in JavaScript', () => {
    const domain = computeTrackingValuesDomain('nan');
    const floats = operands(domain).slice(8);
    expect(floats).toHaveLength(2);
    const first = operands(floats[0])[0];
    expect(first.op === 'condition' && Number.isNaN(first.value)).toBe(true);
  });

  test('infinity adds float ranges without integer equalities', () => {
    const domain = computeTrackingValuesDomain('inf');
    expect(operands(domain)).toHaveLength(10);
    expect(operands(domain).slice(8)).toEqual([
      {
        op: 'and',
        operands: [
          {
            op: 'condition',
            field: 'old_value_float',
            operator: '>=',
            value: Number.POSITIVE_INFINITY,
          },
          {
            op: 'condition',
            field: 'old_value_float',
            operator: '<=',
            value: Number.POSITIVE_INFINITY,
          },
        ],
      },
      {
        op: 'and',
        operands: [
          {
            op: 'condition',
            field: 'new_value_float',
            operator: '>=',
            value: Number.POSITIVE_INFINITY,
          },
          {
            op: 'condition',
            field: 'new_value_float',
            operator: '<=',
            value: Number.POSITIVE_INFINITY,
          },
        ],
      },
    ]);
  });
});
