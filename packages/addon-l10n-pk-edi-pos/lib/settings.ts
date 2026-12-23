// The FBR settings fields of a POS configuration.
// Source: odoo-old/addons/l10n_pk_edi_pos/models/res_config_settings.py:7-13.

/**
 * `res.config.settings` field -> the `pos.config` field it mirrors with
 * `readonly=False` (models/res_config_settings.py:7-13). Related fields are
 * ORM wiring; this table is the mapping itself.
 */
export const POS_FBR_SETTINGS_FIELDS = [
  ['pos_l10n_pk_edi_pos_enabled', 'l10n_pk_edi_pos_enabled'],
  ['pos_l10n_pk_edi_pos_identifier', 'l10n_pk_edi_pos_identifier'],
  ['pos_l10n_pk_edi_pos_test_identifier', 'l10n_pk_edi_pos_test_identifier'],
  ['pos_l10n_pk_edi_pos_token', 'l10n_pk_edi_pos_token'],
  ['pos_l10n_pk_edi_pos_charge_service_fee', 'l10n_pk_edi_pos_charge_service_fee'],
  ['pos_l10n_pk_edi_pos_service_fee_product_id', 'l10n_pk_edi_pos_service_fee_product_id'],
  ['pos_l10n_pk_edi_pos_sandbox', 'l10n_pk_edi_pos_sandbox'],
] as const;
