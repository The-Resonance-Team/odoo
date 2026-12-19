import { describe, expect, test } from 'bun:test';

import type { ParseModelFieldInfo } from '../index';
import { parseImportData } from '../index';

// Odoo 20 source: addons/base_import/models/base_import.py:1387-1440.

const MODELS: Record<string, Record<string, ParseModelFieldInfo>> = {
  'res.partner': {
    amount: { type: 'float' },
    date: { type: 'date' },
    dt: { type: 'datetime' },
    partner_id: { type: 'many2one', relation: 'res.partner' },
    name: { type: 'char' },
  },
};

const lookup = (model: string) => MODELS[model] ?? {};

describe('parseImportData (base_import.py:1387-1440)', () => {
  test('parses floats and dates of the mapped columns', () => {
    const data = [['1,5', '02/01/2024', '02/01/2024 03:04:05']];
    parseImportData(
      data,
      ['amount', 'date', 'dt'],
      {
        date_format: '%d/%m/%Y',
        datetime_format: '%d/%m/%Y %H:%M:%S',
        float_decimal_separator: ',',
      },
      'res.partner',
      lookup,
      { isKnownCurrency: () => false },
    );
    expect(data).toEqual([['1.5', '2024-01-02', '2024-01-02 03:04:05']]);
  });

  test('recurses into relational paths', () => {
    const data = [['x', '02/01/2024']];
    parseImportData(
      data,
      ['partner_id/name', 'partner_id/date'],
      { date_format: '%d/%m/%Y' },
      'res.partner',
      lookup,
    );
    expect(data).toEqual([['x', '2024-01-02']]);
  });

  test('columns that are not mapped are untouched', () => {
    const data = [['1,5']];
    parseImportData(data, ['name'], {}, 'res.partner', lookup);
    expect(data).toEqual([['1,5']]);
  });
});
