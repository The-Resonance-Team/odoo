// Pure port of the fleet extension of res.config.settings.
// Source: odoo-old/addons/fleet/models/res_config_settings.py (pinned
// 67611077d3ee):
//   delay_alert_contract :10
// The get/set of the config parameter and the settings form stay in the
// caller; the int read matches ir.config_parameter.get_int.

/** The config parameter the settings field writes (`config_parameter`). */
export const DELAY_ALERT_CONTRACT_PARAM = 'hr_fleet.delay_alert_contract';

/** `delay_alert_contract` default (:10) and the get_int default. */
export const DELAY_ALERT_CONTRACT_DEFAULT = 30;

// Python int() accepts surrounding whitespace, a sign and underscores
// between digits; only decimal ASCII forms are reproduced.
const PYTHON_INT_PATTERN = /^[+-]?\d(?:_?\d)*$/;

/**
 * get_int of `hr_fleet.delay_alert_contract`
 * (odoo/addons/base/models/ir_config_parameter.py:108-113 and :132-161):
 * the stored string as an int, or 30 when it is unset or invalid. Odoo logs a
 * warning for an invalid value and returns the default; the port has no
 * logger.
 */
export function getDelayAlertContract(rawValue: string | null | undefined): number {
  if (rawValue === null || rawValue === undefined) {
    return DELAY_ALERT_CONTRACT_DEFAULT;
  }
  const text = rawValue.trim();
  if (!PYTHON_INT_PATTERN.test(text)) {
    return DELAY_ALERT_CONTRACT_DEFAULT;
  }
  return Number(text.replaceAll('_', ''));
}
