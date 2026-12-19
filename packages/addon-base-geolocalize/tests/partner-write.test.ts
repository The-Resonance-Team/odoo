import { describe, expect, test } from 'bun:test';

import {
  type RegeolocalizeWriteInput,
  shouldSkipGeoLocalize,
  shouldTriggerRegeolocalizeOnWrite,
} from '../index';

// Odoo 20 source: odoo-old/addons/base_geolocalize/models/res_partner.py
//   geo_localize :32-40 (guard), write :69-77 (cron trigger)
// Odoo tests: tests/test_geolocalize.py
//   test_write_triggers_regeolocalization_on_address_change
//   test_write_address_change_without_coordinates_does_not_flag

const displayAddressDepends = ['street', 'street2', 'zip', 'city', 'state_id', 'country_id'];

function writeInput(overrides: Partial<RegeolocalizeWriteInput> = {}): RegeolocalizeWriteInput {
  return {
    changedFields: [],
    displayAddressDepends,
    anyShouldBeGeolocalized: false,
    cronExists: true,
    ...overrides,
  };
}

describe('shouldSkipGeoLocalize', () => {
  test('a ready registry and no flags does not skip', () => {
    // :34-40
    expect(shouldSkipGeoLocalize({ registryReady: true })).toBe(false);
  });

  test('each Odoo guard skips unless forced', () => {
    const guards = [
      { importFile: true },
      { currentTest: true },
      { registryReady: false },
      { installDemo: true },
    ];
    for (const guard of guards) {
      expect(shouldSkipGeoLocalize({ registryReady: true, ...guard })).toBe(true);
      expect(shouldSkipGeoLocalize({ registryReady: true, forceGeoLocalize: true, ...guard })).toBe(
        false,
      );
    }
  });
});

describe('shouldTriggerRegeolocalizeOnWrite', () => {
  test('an unrelated field does not flag nor trigger', () => {
    // partners.write({'email': ...}) -> no flag, no trigger
    expect(
      shouldTriggerRegeolocalizeOnWrite(
        writeInput({ changedFields: ['email'], anyShouldBeGeolocalized: false }),
      ),
    ).toBe(false);
  });

  test('coordinates written directly do not trigger', () => {
    // partners.write({'partner_latitude': ..., 'partner_longitude': ...})
    // Those are not in _display_address_depends().
    expect(
      shouldTriggerRegeolocalizeOnWrite(
        writeInput({
          changedFields: ['partner_latitude', 'partner_longitude'],
          anyShouldBeGeolocalized: false,
        }),
      ),
    ).toBe(false);
  });

  test('an address change on a flagged partner triggers the cron', () => {
    // partners.write({'street': 'New Street'}) after they were geolocalized.
    expect(
      shouldTriggerRegeolocalizeOnWrite(
        writeInput({ changedFields: ['street'], anyShouldBeGeolocalized: true }),
      ),
    ).toBe(true);
  });

  test('an address change without a flagged partner does not trigger', () => {
    // test_write_address_change_without_coordinates_does_not_flag
    expect(
      shouldTriggerRegeolocalizeOnWrite(
        writeInput({ changedFields: ['street'], anyShouldBeGeolocalized: false }),
      ),
    ).toBe(false);
  });

  test('a missing cron record does not trigger', () => {
    // :74 env.ref(..., raise_if_not_found=False) is empty.
    expect(
      shouldTriggerRegeolocalizeOnWrite(
        writeInput({ changedFields: ['street'], anyShouldBeGeolocalized: true, cronExists: false }),
      ),
    ).toBe(false);
  });

  test('a non-address field among the changed ones still counts when one is an address field', () => {
    expect(
      shouldTriggerRegeolocalizeOnWrite(
        writeInput({
          changedFields: ['email', 'city'],
          anyShouldBeGeolocalized: true,
        }),
      ),
    ).toBe(true);
  });
});
