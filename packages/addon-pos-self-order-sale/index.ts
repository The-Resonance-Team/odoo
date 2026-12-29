// Public entry point: pure ports of Odoo 20 pos_self_order_sale.
// Implementation lives in lib/ and is private (packages/README.md). The
// res.config.settings onchange's recordset loop, super() call, XML ref
// resolution and writes, the inherited view and the data record's storage are
// not ported; docs/diff/pos_self_order_sale.md maps every item.

export type { SaleTeamRecord } from './lib/kiosk-sale-team';
export { KIOSK_SALE_TEAM, POS_SALES_TEAM_XML_ID } from './lib/kiosk-sale-team';

export type { KioskSaleTeamInput, KioskSaleTeamPlan } from './lib/res-config-settings';
export { KIOSK_SELF_ORDERING_MODE, planKioskSaleTeamAssignment } from './lib/res-config-settings';
