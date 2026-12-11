import { describe, expect, test } from 'bun:test';

import {
  computeCo2EmissionUnit,
  computeModelCount,
  computeModelDisplayName,
  computeVehicleCount,
  getYearSelection,
  searchModelDisplayNameDomain,
} from '../index';

// Odoo 20 source: odoo-old/addons/fleet/models/fleet_vehicle_model.py,
// fleet_vehicle_model_brand.py and fleet_vehicle.py (pinned 67611077d3ee).

describe('computeModelDisplayName (_compute_display_name, model :79-85)', () => {
  test('the brand prefixes the model name', () => {
    expect(computeModelDisplayName({ name: 'A3', brandName: 'Audi' })).toBe('Audi/A3');
  });

  test('a missing brand keeps the model name', () => {
    expect(computeModelDisplayName({ name: 'A3', brandName: null })).toBe('A3');
    expect(computeModelDisplayName({ name: 'A3' })).toBe('A3');
  });
});

describe('searchModelDisplayNameDomain (_search_display_name, model :73-77)', () => {
  test('the domain matches the name or the brand name', () => {
    expect(searchModelDisplayNameDomain('=', 'A3')).toEqual([
      '|',
      ['name', '=', 'A3'],
      ['brand_id.name', '=', 'A3'],
    ]);
  });

  test('a positive operator such as ilike is allowed', () => {
    expect(searchModelDisplayNameDomain('ilike', 'aud')).toEqual([
      '|',
      ['name', 'ilike', 'aud'],
      ['brand_id.name', 'ilike', 'aud'],
    ]);
  });

  test('negative operators return NotImplemented (null)', () => {
    // Domain.NEGATIVE_OPERATORS: !=, not in, not like, not ilike, ...
    expect(searchModelDisplayNameDomain('!=', 'A3')).toBeNull();
    expect(searchModelDisplayNameDomain('not in', ['A3'])).toBeNull();
  });
});

describe('computeVehicleCount (_compute_vehicle_count, model :87-93)', () => {
  test('the read-group count is looked up per model', () => {
    expect(computeVehicleCount(1n, new Map([[1n, 3]]))).toBe(3);
  });

  test('a model without vehicles counts zero', () => {
    expect(computeVehicleCount(9n, new Map([[1n, 3]]))).toBe(0);
  });
});

describe('computeModelCount (_compute_model_count, brand :18-26)', () => {
  const models = [
    { brandId: 1n, active: true },
    { brandId: 1n, active: true },
    { brandId: 1n, active: false },
    { brandId: 2n, active: true },
  ];

  test('only active models of the brand are counted', () => {
    expect(computeModelCount(1n, models)).toBe(2);
  });

  test('a brand without models counts zero', () => {
    expect(computeModelCount(9n, models)).toBe(0);
  });
});

describe('computeCo2EmissionUnit (:251-257, model :95-101)', () => {
  test('kilometres display g/km', () => {
    expect(computeCo2EmissionUnit('km')).toBe('g/km');
  });

  test('miles display g/mi', () => {
    expect(computeCo2EmissionUnit('mi')).toBe('g/mi');
  });
});

describe('getYearSelection (_get_year_selection, :34-36 and model :28-30)', () => {
  test('the selection runs from 1970 through the current year', () => {
    const selection = getYearSelection(2026);
    expect(selection).toHaveLength(57);
    expect(selection[0]).toEqual(['1970', 1970]);
    expect(selection.at(-1)).toEqual(['2026', 2026]);
  });

  test('the current year is included', () => {
    expect(getYearSelection(1970)).toEqual([['1970', 1970]]);
  });
});
