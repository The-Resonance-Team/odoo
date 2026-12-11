import { describe, expect, test } from 'bun:test';

import { computeModelInfoByXmlid } from '../index';

// Odoo 20 source: odoo-old/addons/fleet/models/mail_activity_type.py (:7-14).
// The mail.activity.type master-data protections are ORM/DML and are not
// ported; this is the pure map the protections read.

describe('computeModelInfoByXmlid (_get_model_info_by_xmlid, :7-14)', () => {
  test('the fleet contract renewal activity is added and may not be unlinked', () => {
    expect(computeModelInfoByXmlid({})).toEqual({
      'fleet.mail_act_fleet_contract_to_renew': {
        res_model: 'fleet.vehicle.log.contract',
        unlink: false,
      },
    });
  });

  test('inherited entries are kept', () => {
    expect(
      computeModelInfoByXmlid({
        'mail.mail_activity_data_todo': { res_model: 'mail.activity', unlink: false },
      }),
    ).toEqual({
      'mail.mail_activity_data_todo': { res_model: 'mail.activity', unlink: false },
      'fleet.mail_act_fleet_contract_to_renew': {
        res_model: 'fleet.vehicle.log.contract',
        unlink: false,
      },
    });
  });

  test('the fleet key is set unconditionally, overriding an inherited one', () => {
    expect(
      computeModelInfoByXmlid({
        'fleet.mail_act_fleet_contract_to_renew': {
          res_model: 'something.else',
          unlink: true,
        },
      })['fleet.mail_act_fleet_contract_to_renew'],
    ).toEqual({ res_model: 'fleet.vehicle.log.contract', unlink: false });
  });
});
