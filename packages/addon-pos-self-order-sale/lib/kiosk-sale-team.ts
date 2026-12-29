// The kiosk sale team data record of Odoo 20 `pos_self_order_sale`
// (`data/kiosk_sale_team.xml`), as plain values. Creating the `crm.team`
// record is storage work and stays with `pkg-db` and the caller.
//
// Source: odoo-old/addons/pos_self_order_sale/data/kiosk_sale_team.xml

/** The record's xml id: `pos_self_order_sale.pos_sales_team`. */
export const POS_SALES_TEAM_XML_ID = 'pos_self_order_sale.pos_sales_team';

export interface SaleTeamRecord {
  readonly xmlId: string;
  readonly model: 'crm.team';
  readonly name: string;
  /** `<data noupdate="1">`: the record is not updated on module upgrade. */
  readonly noupdate: boolean;
}

/**
 * The `crm.team` record (`:3-7`): id `pos_sales_team`, name
 * `Kiosk Sale Team`, inside a `noupdate` data block.
 */
export const KIOSK_SALE_TEAM: SaleTeamRecord = {
  xmlId: POS_SALES_TEAM_XML_ID,
  model: 'crm.team',
  name: 'Kiosk Sale Team',
  noupdate: true,
};
