import { describe, expect, test } from 'bun:test';

import { isModelToMigrate, joinModelNames, parseModelNames, splitModelNames } from '../index';

// Odoo 20 source: odoo-old/addons/cloud_storage_migration/models
//   cloud_storage_migration_report.py _compute_*_to_migrate :82-92
//   res_config_settings.py _compute_*_model_ids / _inverse_*_model_ids :42-62

const KNOWN = new Set(['res.partner', 'res.users']);

describe('splitModelNames', () => {
  test('splits without trimming', () => {
    expect(splitModelNames('res.partner, res.users')).toEqual(['res.partner', ' res.users']);
  });

  test('an unset value is one empty name, like Odoo get_str().split(",")', () => {
    expect(splitModelNames(null)).toEqual(['']);
    expect(splitModelNames('')).toEqual(['']);
  });
});

describe('parseModelNames', () => {
  test('strips, drops empties and unknown models', () => {
    expect(parseModelNames('res.partner, res.users,,unknown', KNOWN)).toEqual([
      'res.partner',
      'res.users',
    ]);
  });

  test('deduplicates while keeping first-seen order', () => {
    expect(parseModelNames('res.users,res.partner,res.users', KNOWN)).toEqual([
      'res.users',
      'res.partner',
    ]);
  });

  test('an unset value yields no names', () => {
    expect(parseModelNames(null, KNOWN)).toEqual([]);
  });
});

describe('joinModelNames', () => {
  test('joins in order', () => {
    expect(joinModelNames(['res.partner', 'res.users'])).toBe('res.partner,res.users');
  });

  test('nothing selected is the empty string', () => {
    expect(joinModelNames([])).toBe('');
  });
});

describe('isModelToMigrate', () => {
  test('a configured known model is selected', () => {
    expect(isModelToMigrate('res.partner', 'res.users, res.partner', KNOWN)).toBe(true);
  });

  test('an unconfigured or unknown model is not selected', () => {
    expect(isModelToMigrate('res.partner', 'res.users', KNOWN)).toBe(false);
    expect(isModelToMigrate('res.partner', 'res.partner', new Set())).toBe(false);
  });
});
