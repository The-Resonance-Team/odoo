import { describe, expect, test } from 'bun:test';

import {
  CONFIGURATION_PARAMETER_KEYS,
  buildConfigurationAction,
  computeAllModelIds,
  computeMessageModelIds,
  joinModelNames,
} from '../index';

// Odoo 20 source: odoo-old/addons/cloud_storage_migration/models/res_config_settings.py
//   _compute_*_model_ids :42-48, :53-59; _inverse_*_model_ids :50-51, :61-62
//   action_open_cloud_storage_migration_configurations :64-79
// Odoo tests: addons/cloud_storage_migration/tests/test_res_config_settings.py
//   test_remove_message_model_from_settings, test_remove_all_model_from_settings

const KNOWN = new Set(['res.partner', 'res.users']);

describe('computeMessageModelIds', () => {
  test('an empty value clears the field', () => {
    expect(computeMessageModelIds(null, KNOWN)).toBeNull();
    expect(computeMessageModelIds('', KNOWN)).toBeNull();
  });

  test('known models are selected after trimming', () => {
    expect(computeMessageModelIds('res.partner, res.users', KNOWN)).toEqual([
      'res.partner',
      'res.users',
    ]);
  });

  test('a non-empty value with no known model selects nothing, not null', () => {
    expect(computeMessageModelIds('unknown', KNOWN)).toEqual([]);
  });
});

describe('computeAllModelIds', () => {
  test('an empty value clears the field', () => {
    expect(computeAllModelIds(null)).toBeNull();
  });

  test('the search names are the raw split, without trimming', () => {
    // Odoo computes a filtered tuple on :58 but searches the raw split on :59.
    expect(computeAllModelIds('res.partner, res.users')).toEqual(['res.partner', ' res.users']);
  });
});

describe('joinModelNames', () => {
  test('setting both models writes both', () => {
    // test_remove_message_model_from_settings / test_remove_all_model_from_settings:
    // after selecting partner and users the parameter holds both.
    const configured = joinModelNames(['res.partner', 'res.users']);
    expect(new Set(configured.split(','))).toEqual(new Set(['res.partner', 'res.users']));
  });

  test('removing one model leaves only the remaining record', () => {
    // The web client sends link commands for the remaining records; the ORM
    // resolves the x2many to that single record, and the inverse writes it.
    expect(joinModelNames(['res.partner'])).toBe('res.partner');
  });
});

describe('buildConfigurationAction', () => {
  test('opens the migration parameters in an ir.config_parameter window', () => {
    expect(buildConfigurationAction()).toEqual({
      type: 'ir.actions.act_window',
      res_model: 'ir.config_parameter',
      view_mode: 'list,form',
      domain: [['key', 'in', [...CONFIGURATION_PARAMETER_KEYS]]],
      target: 'current',
    });
  });

  test('lists exactly the parameters the settings action opens', () => {
    expect([...CONFIGURATION_PARAMETER_KEYS]).toEqual([
      'cloud_storage_min_file_size',
      'cloud_storage_migration_max_file_size',
      'cloud_storage_migration_max_batch_file_size',
      'cloud_storage_migration_message_models',
      'cloud_storage_migration_all_models',
      'cloud_storage_migration_min_attachment_id',
      'cloud_storage_migration_max_attachment_id',
    ]);
  });

  test('accepts a custom key list', () => {
    expect(buildConfigurationAction(['a']).domain).toEqual([['key', 'in', ['a']]]);
  });
});
