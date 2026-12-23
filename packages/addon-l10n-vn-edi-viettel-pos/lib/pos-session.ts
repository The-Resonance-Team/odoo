// Pure port of the `pos.session` extension. Source:
// odoo-old/addons/l10n_vn_edi_viettel_pos/models/pos_session.py.

import type { PosDataRecord } from './types';

export interface PosSessionDataValues {
  /** Records returned by the base `_load_pos_data_read`. */
  readonly data: readonly PosDataRecord[];
  /** `env.company.country_id.code` (pos_session.py:12). */
  readonly countryCode: string | null | undefined;
  /** Id of `l10n_vn_edi_viettel_pos.partner_walk_in_customer`. */
  readonly walkInCustomerId: number;
}

/**
 * `PosSession._load_pos_data_read` (pos_session.py:9-15): for a Vietnamese
 * company, make the walk-in customer the POS default customer. Odoo mutates
 * `data[0]`; the port returns a new list with the same resulting values.
 */
export function applyPosSessionDefaultCustomer(values: PosSessionDataValues): PosDataRecord[] {
  const data = values.data.map((record) => ({ ...record }));
  if (data.length === 0 || values.countryCode !== 'VN') {
    return data;
  }
  data[0]!._default_customer_id = values.walkInCustomerId;
  return data;
}
