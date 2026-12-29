import { describe, expect, test } from 'bun:test';

import {
  computeIsDropshipPicking,
  isToExternalLocation,
  selectPickingDescription,
  splitPickingIdsByDropship,
} from '../index';
import type { LocationRef } from '@odoo/addon-stock-account';

// Odoo 20 source: odoo-old/addons/stock_dropshipping/models/stock.py
//   StockPicking._compute_is_dropship :37-41, _is_to_external_location :43-46;
//   product.py ProductProduct._get_description :9-13.

const location = (usage: LocationRef['usage'], companyId: bigint | null = 1n): LocationRef => ({
  usage,
  companyId,
});

describe('computeIsDropshipPicking (_compute_is_dropship, :37-41)', () => {
  test('a supplier to customer picking is a dropship', () => {
    expect(
      computeIsDropshipPicking({ source: location('supplier'), destination: location('customer') }),
    ).toBe(true);
  });

  test('a company-less transit endpoint counts as external', () => {
    // :40-41 transit without company is treated like supplier/customer.
    const transit = location('transit', null);
    expect(computeIsDropshipPicking({ source: transit, destination: location('customer') })).toBe(
      true,
    );
    expect(computeIsDropshipPicking({ source: location('supplier'), destination: transit })).toBe(
      true,
    );
  });

  test('a transit with a company is not external', () => {
    expect(
      computeIsDropshipPicking({
        source: location('transit', 1n),
        destination: location('customer'),
      }),
    ).toBe(false);
  });

  test('an internal endpoint breaks the dropship', () => {
    expect(
      computeIsDropshipPicking({ source: location('internal'), destination: location('customer') }),
    ).toBe(false);
    expect(
      computeIsDropshipPicking({ source: location('supplier'), destination: location('internal') }),
    ).toBe(false);
  });

  test('the reverse direction is not a dropship', () => {
    expect(
      computeIsDropshipPicking({ source: location('customer'), destination: location('supplier') }),
    ).toBe(false);
  });
});

describe('isToExternalLocation (_is_to_external_location, :43-46)', () => {
  test('a dropship picking is external', () => {
    // :45 super() or is_dropship.
    expect(isToExternalLocation(false, true)).toBe(true);
  });

  test('the base result is kept', () => {
    expect(isToExternalLocation(true, false)).toBe(true);
    expect(isToExternalLocation(false, false)).toBe(false);
  });
});

describe('splitPickingIdsByDropship (purchase.py:23-28, sale.py:20-25)', () => {
  test('each action gets its pickings, keeping order', () => {
    expect(
      splitPickingIdsByDropship([
        { id: 1n, isDropship: false },
        { id: 2n, isDropship: true },
        { id: 3n, isDropship: false },
        { id: 4n, isDropship: true },
      ]),
    ).toEqual({ regular: [1n, 3n], dropship: [2n, 4n] });
  });

  test('no dropship leaves the regular list whole', () => {
    expect(splitPickingIdsByDropship([{ id: 9n, isDropship: false }])).toEqual({
      regular: [9n],
      dropship: [],
    });
  });
});

describe('selectPickingDescription (_get_description, product.py:9-13)', () => {
  const input = {
    pickingTypeCode: 'dropship',
    descriptionPickingout: 'description_out',
    displayName: 'Pen drive',
    superDescription: 'internal note',
  };

  test('a dropship picking uses the outgoing description', () => {
    // Odoo test_00_dropship asserts the picking description is
    // description_pickingout, not the internal note.
    expect(selectPickingDescription(input)).toBe('description_out');
  });

  test('an empty outgoing description falls back to the display name', () => {
    // :10 description_pickingout or display_name.
    expect(selectPickingDescription({ ...input, descriptionPickingout: '' })).toBe('Pen drive');
  });

  test('other picking types keep the base description', () => {
    expect(selectPickingDescription({ ...input, pickingTypeCode: 'outgoing' })).toBe(
      'internal note',
    );
    expect(selectPickingDescription({ ...input, pickingTypeCode: null })).toBe('internal note');
  });
});
