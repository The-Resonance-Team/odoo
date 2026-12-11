// Pure port of the fleet mail.activity.type override.
// Source: odoo-old/addons/fleet/models/mail_activity_type.py (pinned
// 67611077d3ee).

export interface ActivityModelInfo {
  readonly res_model: string;
  readonly unlink: boolean;
}

export type ActivityModelInfoMap = Readonly<Record<string, ActivityModelInfo>>;

/**
 * `_get_model_info_by_xmlid` (mail_activity_type.py:7-14): the inherited
 * master-data map plus the fleet contract renewal activity, which may not be
 * unlinked.
 */
export function computeModelInfoByXmlid(inherited: ActivityModelInfoMap): ActivityModelInfoMap {
  return {
    ...inherited,
    'fleet.mail_act_fleet_contract_to_renew': {
      res_model: 'fleet.vehicle.log.contract',
      unlink: false,
    },
  };
}
