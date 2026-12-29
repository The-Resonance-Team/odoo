// Pure ports of res.config.settings.
// Source: odoo-old/addons/cloud_storage_migration/models/res_config_settings.py
//   _compute_cloud_storage_migration_message_model_ids :42-48
//   _inverse_cloud_storage_migration_message_model_ids :50-51
//   _compute_cloud_storage_migration_all_model_ids     :53-59
//   _inverse_cloud_storage_migration_all_model_ids     :61-62
//   action_open_cloud_storage_migration_configurations :64-79
// The ir.model search and the x2many/ORM plumbing stay in the caller.

import { parseModelNames, splitModelNames } from './models';

/**
 * `_compute_cloud_storage_migration_message_model_ids` (:42-48): an empty
 * value clears the field (Odoo assigns False), otherwise the known models are
 * selected. A non-empty value with no known model selects nothing.
 */
export function computeMessageModelIds(
  value: string | null | undefined,
  knownModels: ReadonlySet<string>,
): string[] | null {
  if (!value) {
    return null;
  }
  return parseModelNames(value, knownModels);
}

/**
 * `_compute_cloud_storage_migration_all_model_ids` (:53-59): the same empty
 * check, but the ir.model search uses the unfiltered `split(',')` list. The
 * filtered tuple Odoo computes on :58 is dead code, so names with surrounding
 * spaces do not match here, unlike the message compute.
 */
export function computeAllModelIds(value: string | null | undefined): string[] | null {
  if (!value) {
    return null;
  }
  return splitModelNames(value);
}

/** The config parameters the settings action opens (:69-77). */
export const CONFIGURATION_PARAMETER_KEYS = [
  'cloud_storage_min_file_size',
  'cloud_storage_migration_max_file_size',
  'cloud_storage_migration_max_batch_file_size',
  'cloud_storage_migration_message_models',
  'cloud_storage_migration_all_models',
  'cloud_storage_migration_min_attachment_id',
  'cloud_storage_migration_max_attachment_id',
] as const;

/** `[('key', 'in', keys)]`. */
export type ConfigurationParameterDomain = readonly ['key', 'in', readonly string[]];

/** The window action returned by the settings button. */
export interface ConfigurationWindowAction {
  readonly type: 'ir.actions.act_window';
  readonly res_model: 'ir.config_parameter';
  readonly view_mode: 'list,form';
  readonly domain: readonly ConfigurationParameterDomain[];
  readonly target: 'current';
}

/**
 * `action_open_cloud_storage_migration_configurations` (:64-79): a window
 * action on ir.config_parameter restricted to the migration parameters.
 */
export function buildConfigurationAction(
  keys: readonly string[] = CONFIGURATION_PARAMETER_KEYS,
): ConfigurationWindowAction {
  return {
    type: 'ir.actions.act_window',
    res_model: 'ir.config_parameter',
    view_mode: 'list,form',
    domain: [['key', 'in', keys]],
    target: 'current',
  };
}
