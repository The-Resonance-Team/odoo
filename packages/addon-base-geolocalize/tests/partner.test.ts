import { describe, expect, test } from 'bun:test';

import {
  buildGeoLocalizeNotification,
  computeShouldBeGeolocalized,
  cronProgressRemaining,
  geoAddressFromPartner,
  isGeolocalized,
  isGeolocalizedWithFlag,
  planGeoLocalizeQueries,
  planPartnerGeoLocalizeWrite,
  selectGeoLocalizeResult,
  shouldNotifyGeoLocalizeFailure,
} from '../index';

// Odoo 20 source: odoo-old/addons/base_geolocalize/models/res_partner.py
//   _compute_should_be_geolocalized :13-16, _is_geolocalized :18-20,
//   _geo_localize :22-30, geo_localize :32-67, _cron_geolocalize :79-86
// and odoo-old/odoo/addons/base/models/res_partner.py _is_geolocalized :1802-1804

describe('isGeolocalized', () => {
  test('either coordinate is enough (base uses or)', () => {
    // base res_partner.py:1802-1804 bool(partner_latitude or partner_longitude)
    expect(isGeolocalized({ partnerLatitude: 10, partnerLongitude: null })).toBe(true);
    expect(isGeolocalized({ partnerLatitude: null, partnerLongitude: 20 })).toBe(true);
    expect(isGeolocalized({ partnerLatitude: 10, partnerLongitude: 20 })).toBe(true);
  });

  test('no coordinates, or zeros, are not geolocalized', () => {
    expect(isGeolocalized({})).toBe(false);
    expect(isGeolocalized({ partnerLatitude: 0, partnerLongitude: 0 })).toBe(false);
  });
});

describe('isGeolocalizedWithFlag', () => {
  test('a flagged partner is not geolocalized', () => {
    // res_partner.py:18-20 super()._is_geolocalized() and not should_be_geolocalized
    expect(isGeolocalizedWithFlag({ partnerLatitude: 10, shouldBeGeolocalized: true })).toBe(false);
    expect(isGeolocalizedWithFlag({ partnerLatitude: 10, shouldBeGeolocalized: false })).toBe(true);
    expect(isGeolocalizedWithFlag({ shouldBeGeolocalized: true })).toBe(false);
  });
});

describe('computeShouldBeGeolocalized', () => {
  test('the flag stays set or is set by coordinates', () => {
    // :13-16 should = should or bool(_is_geolocalized()), which reduces to the coordinates.
    expect(computeShouldBeGeolocalized(false, {})).toBe(false);
    expect(computeShouldBeGeolocalized(false, { partnerLatitude: 10 })).toBe(true);
    expect(computeShouldBeGeolocalized(true, {})).toBe(true);
  });

  test('an address change on a never-geolocalized partner does not flag it', () => {
    // test_write_address_change_without_coordinates_does_not_flag
    expect(
      computeShouldBeGeolocalized(false, { partnerLatitude: null, partnerLongitude: null }),
    ).toBe(false);
  });
});

describe('geoAddressFromPartner', () => {
  test('maps the partner fields _geo_localize passes', () => {
    // :43-49 street, zip, city, state_id.name, country_id.name
    expect(
      geoAddressFromPartner({
        street: '1 Main St',
        zip: '12345',
        city: 'Springfield',
        stateName: 'IL',
        countryName: 'USA',
      }),
    ).toEqual({
      street: '1 Main St',
      zip: '12345',
      city: 'Springfield',
      state: 'IL',
      country: 'USA',
    });
  });
});

describe('planGeoLocalizeQueries', () => {
  test('the full address first, then city/state/country, forcing the country', () => {
    // :25-29
    const plan = planGeoLocalizeQueries({
      street: '1 Main St',
      zip: '12345',
      city: 'Springfield',
      state: 'IL',
      country: 'USA',
    });
    expect(plan.primary).toEqual({
      street: '1 Main St',
      zip: '12345',
      city: 'Springfield',
      state: 'IL',
      country: 'USA',
    });
    expect(plan.fallback).toEqual({ city: 'Springfield', state: 'IL', country: 'USA' });
    expect(plan.forceCountry).toBe('USA');
  });

  test('an empty country forces nothing', () => {
    expect(planGeoLocalizeQueries({ country: '' }).forceCountry).toBeNull();
    expect(planGeoLocalizeQueries({}).forceCountry).toBeNull();
  });
});

describe('selectGeoLocalizeResult', () => {
  test('the fallback is used only when the primary is None', () => {
    // :26-29 if result is None
    expect(selectGeoLocalizeResult([1, 2], [3, 4])).toEqual([1, 2]);
    expect(selectGeoLocalizeResult(null, [3, 4])).toEqual([3, 4]);
    expect(selectGeoLocalizeResult(null, null)).toBeNull();
  });

  test('a (0, 0) tuple is a result', () => {
    // A non-empty tuple is truthy in Python.
    expect(selectGeoLocalizeResult([0, 0], [3, 4])).toEqual([0, 0]);
  });
});

describe('planPartnerGeoLocalizeWrite', () => {
  test('a result writes coordinates, today and clears the flag', () => {
    // :51-57
    expect(planPartnerGeoLocalizeWrite([1.5, 2.5], '2026-12-19')).toEqual({
      partnerLatitude: 1.5,
      partnerLongitude: 2.5,
      dateLocalization: '2026-12-19',
      shouldBeGeolocalized: false,
    });
  });

  test('no result writes nothing', () => {
    expect(planPartnerGeoLocalizeWrite(null, '2026-12-19')).toBeNull();
  });

  test('a (0, 0) tuple still writes', () => {
    expect(planPartnerGeoLocalizeWrite([0, 0], '2026-12-19')).not.toBeNull();
  });
});

describe('buildGeoLocalizeNotification', () => {
  test('the warning lists the unmatched display names', () => {
    // test_geo_localization_notification, :60-66
    expect(buildGeoLocalizeNotification(['Test A'])).toEqual({
      type: 'danger',
      title: 'Warning',
      message: 'No match found for Test A address(es).',
    });
    expect(buildGeoLocalizeNotification(['Test A', 'Other'])?.message).toBe(
      'No match found for Test A, Other address(es).',
    );
  });

  test('no unmatched partner means no notification', () => {
    expect(buildGeoLocalizeNotification([])).toBeNull();
  });

  test('a cron run does not notify', () => {
    // :60 ... and not self.env.context.get('cron_id')
    expect(shouldNotifyGeoLocalizeFailure(true, 1)).toBe(false);
    expect(shouldNotifyGeoLocalizeFailure(true, undefined)).toBe(true);
    expect(shouldNotifyGeoLocalizeFailure(false, undefined)).toBe(false);
  });
});

describe('cronProgressRemaining', () => {
  test('an incomplete batch reports what it found, a full one the total', () => {
    // :82 remaining = len(found) if len(found) < batch_size else search_count(domain)
    expect(cronProgressRemaining(5, 20, 100)).toBe(5);
    expect(cronProgressRemaining(20, 20, 100)).toBe(100);
    expect(cronProgressRemaining(25, 20, 100)).toBe(100);
  });
});
