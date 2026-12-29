import { describe, expect, test } from 'bun:test';

import {
  KIOSK_SALE_TEAM,
  KIOSK_SELF_ORDERING_MODE,
  planKioskSaleTeamAssignment,
  POS_SALES_TEAM_XML_ID,
} from '../index';

// Odoo source: odoo-old/addons/pos_self_order_sale/models/res_config_settings.py:9-16
// and data/kiosk_sale_team.xml:3-7. The addon has no tests at the pin, so the
// cases below are derived from the source.

function plan(
  selfOrderingMode: string | null | undefined,
  posCrmTeamId: number | null | undefined,
  salesTeamId: number | null | undefined,
) {
  return planKioskSaleTeamAssignment({ selfOrderingMode, posCrmTeamId, salesTeamId });
}

describe('planKioskSaleTeamAssignment', () => {
  test('a non-kiosk mode never assigns', () => {
    expect(plan('mobile', null, 7)).toEqual({ assign: false, posCrmTeamId: null });
    expect(plan('consultation', null, 7)).toEqual({ assign: false, posCrmTeamId: null });
    expect(plan('nothing', 3, 7)).toEqual({ assign: false, posCrmTeamId: 3 });
  });

  test('an empty mode is not kiosk', () => {
    expect(plan(null, null, 7)).toEqual({ assign: false, posCrmTeamId: null });
    expect(plan(undefined, null, 7)).toEqual({ assign: false, posCrmTeamId: null });
  });

  test('kiosk mode with an existing sale team keeps it', () => {
    expect(plan('kiosk', 3, 7)).toEqual({ assign: false, posCrmTeamId: 3 });
  });

  test('kiosk mode without a sale team assigns the resolved team', () => {
    expect(plan('kiosk', null, 7)).toEqual({ assign: true, posCrmTeamId: 7 });
    expect(plan('kiosk', undefined, 7)).toEqual({ assign: true, posCrmTeamId: 7 });
  });

  test('a missing xml id assigns an empty recordset', () => {
    expect(plan('kiosk', null, null)).toEqual({ assign: true, posCrmTeamId: null });
    expect(plan('kiosk', undefined, undefined)).toEqual({ assign: true, posCrmTeamId: null });
  });
});

describe('kiosk sale team values', () => {
  test('the data record is a noupdate crm.team named Kiosk Sale Team', () => {
    expect(KIOSK_SALE_TEAM).toEqual({
      xmlId: 'pos_self_order_sale.pos_sales_team',
      model: 'crm.team',
      name: 'Kiosk Sale Team',
      noupdate: true,
    });
  });

  test('the xml id is shared by the data record and the onchange', () => {
    expect(POS_SALES_TEAM_XML_ID).toBe('pos_self_order_sale.pos_sales_team');
    expect(KIOSK_SALE_TEAM.xmlId).toBe(POS_SALES_TEAM_XML_ID);
  });

  test('the onchange only reacts to the kiosk mode', () => {
    expect(KIOSK_SELF_ORDERING_MODE).toBe('kiosk');
    expect(plan(KIOSK_SELF_ORDERING_MODE, null, 7)).toEqual({ assign: true, posCrmTeamId: 7 });
    expect(plan('mobile', null, 7)).toEqual({ assign: false, posCrmTeamId: null });
  });
});
