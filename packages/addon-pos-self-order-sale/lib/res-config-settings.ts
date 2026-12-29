// Pure port of the `res.config.settings` onchange of Odoo 20
// `pos_self_order_sale` (`models/res_config_settings.py:9-16`). The
// recordset loop, the `super()` call, the XML ref resolution and the field
// write stay with the caller.
//
// Source: odoo-old/addons/pos_self_order_sale/models/res_config_settings.py

/** `self_ordering_mode` value that turns a POS config into a kiosk (`:14`). */
export const KIOSK_SELF_ORDERING_MODE = 'kiosk';

export interface KioskSaleTeamInput {
  /** `record.pos_config_id.self_ordering_mode`; null or undefined is an empty value. */
  readonly selfOrderingMode: string | null | undefined;
  /** `record.pos_crm_team_id` as an id; null or undefined is Odoo's empty recordset. */
  readonly posCrmTeamId: number | null | undefined;
  /**
   * `env.ref(POS_SALES_TEAM_XML_ID, raise_if_not_found=False)` as an id;
   * null or undefined when the record is missing.
   */
  readonly salesTeamId: number | null | undefined;
}

export interface KioskSaleTeamPlan {
  /** Whether Odoo executes the assignment `record.pos_crm_team_id = ...` (`:16`). */
  readonly assign: boolean;
  /** The resulting `pos_crm_team_id`: a team id, or null for an empty recordset. */
  readonly posCrmTeamId: number | null;
}

/**
 * `_onchange_pos_self_order_kiosk` (`:10-16`): in kiosk mode an empty sale
 * team is filled with the resolved `pos_sales_team`, which is an empty
 * recordset when the xml id is missing. The parent onchange runs first in
 * Odoo and is out of scope.
 */
export function planKioskSaleTeamAssignment(input: KioskSaleTeamInput): KioskSaleTeamPlan {
  const current = input.posCrmTeamId ?? null;
  if (input.selfOrderingMode !== KIOSK_SELF_ORDERING_MODE) {
    return { assign: false, posCrmTeamId: current };
  }
  if (current !== null) {
    return { assign: false, posCrmTeamId: current };
  }
  return { assign: true, posCrmTeamId: input.salesTeamId ?? null };
}
