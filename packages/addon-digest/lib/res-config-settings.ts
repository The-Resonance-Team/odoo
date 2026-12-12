// res.config.settings digest fields.
// Source: odoo-old/addons/digest/models/res_config_settings.py (pinned
// 67611077d3ee):6-10. The fields are storage for two config parameters.

/** config_parameter values of digest_emails and digest_id. */
export const DIGEST_CONFIG_PARAMETERS = {
  emails: 'digest.default_digest_emails',
  digest: 'digest.default_digest_id',
} as const;
