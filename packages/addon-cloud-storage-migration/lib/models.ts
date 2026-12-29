// Model-list parsing shared by the migration report, the cron and the
// settings. Odoo keeps the lists in ir.config_parameter and filters each name
// against the models the environment knows.
// Source: odoo-old/addons/cloud_storage_migration/models
//   cloud_storage_migration_report.py  _compute_all_to_migrate :82-86
//                                      _compute_message_to_migrate :88-92
//   res_config_settings.py             _compute_*_model_ids :42-48, :53-59
//                                      _inverse_*_model_ids :50-51, :61-62
// The ir.model search, the recordset and the config parameter writes stay in
// the caller.

/**
 * Odoo's `.split(',')` on a config parameter. Unset is the empty string, which
 * splits to one empty name; callers that filter drop it.
 */
export function splitModelNames(value: string | null | undefined): string[] {
  return (value ?? '').split(',');
}

/**
 * The filtered tuple Odoo builds for the report computes, the message
 * settings compute and the cron: each name is stripped, empty and unknown
 * names are dropped. Odoo collects a set, so names are deduplicated; this
 * port keeps first-seen order, which Odoo does not guarantee.
 */
export function parseModelNames(
  value: string | null | undefined,
  knownModels: ReadonlySet<string>,
): string[] {
  const names: string[] = [];
  const seen = new Set<string>();
  for (const raw of splitModelNames(value)) {
    const name = raw.trim();
    if (!name || !knownModels.has(name) || seen.has(name)) {
      continue;
    }
    seen.add(name);
    names.push(name);
  }
  return names;
}

/**
 * `_inverse_*`: `','.join(records.mapped('model'))`. The caller passes the
 * model names of the records still present in the x2many value, in recordset
 * order.
 */
export function joinModelNames(modelNames: Iterable<string>): string {
  return [...modelNames].join(',');
}

/** `_compute_*_to_migrate`: `record.res_model in model_names`. */
export function isModelToMigrate(
  resModel: string,
  value: string | null | undefined,
  knownModels: ReadonlySet<string>,
): boolean {
  return parseModelNames(value, knownModels).includes(resModel);
}
