// Pure part of the hr_presence settings create.
// Source: odoo-old/addons/hr_presence/models/res_config_settings.py (pinned
// 67611077d3ee)
//   create :7-12

export interface PresenceControlConfig {
  /** `config.hr_presence_control_ip`. */
  readonly hrPresenceControlIp: boolean;
  /** `config.hr_presence_control_email`. */
  readonly hrPresenceControlEmail: boolean;
}

/**
 * `create` (:8-12): after creating the settings, Odoo runs the presence check
 * when any created config enables the IP or the email control.
 */
export function shouldCheckPresence(configs: readonly PresenceControlConfig[]): boolean {
  return configs.some((config) => config.hrPresenceControlIp || config.hrPresenceControlEmail);
}
