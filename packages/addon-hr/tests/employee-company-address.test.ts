import { describe, expect, test } from 'bun:test';

import { displayAddress } from '@odoo/addon-base';
import type { AddressParts } from '@odoo/addon-base';

import {
  checkCompanyChange,
  computeAllowedCountryStateIds,
  computeVersionAddressId,
  computeEmployeeVersionCompanyId,
  computeWorkLocationId,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr/models/hr_version.py:202-254 and
// odoo-old/addons/hr/models/hr_employee.py:2423-2429. Odoo case:
// odoo-old/addons/hr/tests/test_hr_version.py
// test_work_address_follows_work_location.

describe('computeEmployeeVersionCompanyId (_compute_company_id, hr_version.py:202-206)', () => {
  test('the version company follows the employee company', () => {
    expect(
      computeEmployeeVersionCompanyId({
        versionCompanyId: 1n,
        hasEmployee: true,
        employeeCompanyId: 2n,
      }),
    ).toBe(2n);
  });

  test('without an employee the stored company is kept', () => {
    expect(
      computeEmployeeVersionCompanyId({
        versionCompanyId: 1n,
        hasEmployee: false,
        employeeCompanyId: null,
      }),
    ).toBe(1n);
  });

  test('an employee without a company clears it', () => {
    expect(
      computeEmployeeVersionCompanyId({
        versionCompanyId: 1n,
        hasEmployee: true,
        employeeCompanyId: null,
      }),
    ).toBeNull();
  });
});

describe('computeWorkLocationId (_compute_work_location_id, hr_version.py:217-228)', () => {
  const base = {
    currentWorkLocationId: null,
    currentWorkLocationCompanyId: null,
    companyId: 1n,
    companyParentIds: [1n, 2n],
    hasWorkLocationReadAccess: true,
    officeWorkLocationIds: [7n],
  };

  test('the only office location of the company is selected', () => {
    expect(computeWorkLocationId(base)).toBe(7n);
  });

  test('a location of the company or a parent company is kept', () => {
    expect(
      computeWorkLocationId({
        ...base,
        currentWorkLocationId: 5n,
        currentWorkLocationCompanyId: 2n,
        officeWorkLocationIds: [7n, 8n],
      }),
    ).toBe(5n);
  });

  test('a location of another company is replaced or cleared', () => {
    expect(
      computeWorkLocationId({
        ...base,
        currentWorkLocationId: 5n,
        currentWorkLocationCompanyId: 3n,
      }),
    ).toBe(7n);
    expect(
      computeWorkLocationId({
        ...base,
        currentWorkLocationId: 5n,
        currentWorkLocationCompanyId: 3n,
        officeWorkLocationIds: [7n, 8n],
      }),
    ).toBeNull();
  });

  test('no office location, no company or no read access gives none', () => {
    expect(computeWorkLocationId({ ...base, officeWorkLocationIds: [] })).toBeNull();
    expect(computeWorkLocationId({ ...base, officeWorkLocationIds: [7n, 8n] })).toBeNull();
    expect(computeWorkLocationId({ ...base, companyId: null })).toBeNull();
    expect(computeWorkLocationId({ ...base, hasWorkLocationReadAccess: false })).toBeNull();
  });
});

describe('computeVersionAddressId (_compute_address_id, hr_version.py:208-215)', () => {
  test('the work location address wins over the company default', () => {
    expect(computeVersionAddressId({ workLocationAddressId: 20n, defaultAddressId: 10n })).toBe(
      20n,
    );
  });

  test('without a work location the company default is used', () => {
    expect(computeVersionAddressId({ workLocationAddressId: null, defaultAddressId: 10n })).toBe(
      10n,
    );
    expect(
      computeVersionAddressId({ workLocationAddressId: null, defaultAddressId: null }),
    ).toBeNull();
  });

  test('the selected address formats through addon-base', () => {
    // test_work_address_follows_work_location: the version address is the
    // work location's partner, or the company's without one.
    const companyAddress: AddressParts = {
      street: '1 Company Way',
      city: 'Brussels',
      zip: '1000',
      countryName: 'Belgium',
    };
    const siteAddress: AddressParts = {
      street: '2 Site Road',
      city: 'Ghent',
      zip: '9000',
      countryName: 'Belgium',
    };
    const addressPartsById = new Map<bigint, AddressParts>([
      [10n, companyAddress],
      [20n, siteAddress],
    ]);
    const format = (addressId: bigint | null): string => {
      const parts = addressId === null ? undefined : addressPartsById.get(addressId);
      if (!parts) throw new Error('unknown address');
      return displayAddress(parts);
    };

    expect(
      format(computeVersionAddressId({ workLocationAddressId: 20n, defaultAddressId: 10n })),
    ).toBe('2 Site Road\nGhent 9000\nBelgium');
    expect(
      format(computeVersionAddressId({ workLocationAddressId: null, defaultAddressId: 10n })),
    ).toBe('1 Company Way\nBrussels 1000\nBelgium');
  });
});

describe('computeAllowedCountryStateIds (_compute_allowed_country_state_ids, hr_version.py:246-254)', () => {
  const stateIdsByCountryId = new Map<bigint, readonly bigint[]>([[2n, [20n, 21n]]]);

  test('the private country states are allowed', () => {
    expect(
      computeAllowedCountryStateIds({
        privateCountryId: 2n,
        stateIdsByCountryId,
        allStateIds: [1n, 20n, 21n],
      }),
    ).toEqual([20n, 21n]);
  });

  test('without a private country every state is allowed', () => {
    expect(
      computeAllowedCountryStateIds({
        privateCountryId: null,
        stateIdsByCountryId,
        allStateIds: [1n, 20n, 21n],
      }),
    ).toEqual([1n, 20n, 21n]);
  });

  test('a country without states allows none', () => {
    expect(
      computeAllowedCountryStateIds({
        privateCountryId: 9n,
        stateIdsByCountryId,
        allStateIds: [1n],
      }),
    ).toEqual([]);
  });
});

describe('checkCompanyChange (_onchange_company_id, hr_employee.py:2423-2429)', () => {
  test('changing the company of an existing employee warns', () => {
    expect(checkCompanyChange({ isNewRecord: false })).toEqual({
      title: 'Warning',
      message:
        'To avoid multi company issues (losing the access to your previous contracts, leaves, ...), you should create another employee in the new company instead.',
    });
  });

  test('a new record has no warning', () => {
    expect(checkCompanyChange({ isNewRecord: true })).toBeNull();
  });
});
