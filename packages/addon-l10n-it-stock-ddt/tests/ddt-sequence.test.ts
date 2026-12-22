import { describe, expect, test } from 'bun:test';

import {
  DDT_DEFAULTS,
  DDT_TRANSPORT_METHODS,
  DDT_TRANSPORT_REASONS,
  ddtSequenceCreateValues,
  getDdtSequenceVals,
  postInitDdtSequenceValues,
  selectDdtNumberPickings,
  showPrintDdtButton,
  type DdtPrintPickingInput,
} from '@odoo/addon-l10n-it-stock-ddt';

// Source: odoo-old/addons/l10n_it_stock_ddt/models/stock_picking.py and
// __init__.py (Odoo 20 @ 67611077d3ee).

describe('stock.picking DDT fields and selections (:10-24)', () => {
  test('the Odoo selections and defaults are kept verbatim', () => {
    expect(DDT_TRANSPORT_REASONS).toHaveLength(9);
    expect(DDT_TRANSPORT_REASONS).toContainEqual(['substitution', 'Returned goods']);
    expect(DDT_TRANSPORT_REASONS).toContainEqual(['attemped_sale', 'Attempted Sale']);
    expect(DDT_TRANSPORT_METHODS).toEqual([
      ['sender', 'Sender'],
      ['recipient', 'Recipient'],
      ['courier', 'Courier service'],
    ]);
    expect(DDT_DEFAULTS).toEqual({
      transportReason: 'sale',
      transportMethod: 'sender',
      parcels: 1,
    });
  });
});

describe('_compute_l10n_it_show_print_ddt_button (:26-49)', () => {
  const outgoing: DdtPrintPickingInput = {
    countryCode: 'IT',
    state: 'done',
    isLocked: true,
    pickingTypeCode: 'outgoing',
    movePartnerIds: [7],
    locationUsage: 'internal',
    locationDestUsage: 'customer',
  };

  test('a done, locked Italian outgoing picking prints the DDT', () => {
    expect(showPrintDdtButton(outgoing)).toBe(true);
  });

  test('country, state and lock are all required', () => {
    expect(showPrintDdtButton({ ...outgoing, countryCode: 'FR' })).toBe(false);
    expect(showPrintDdtButton({ ...outgoing, state: 'assigned' })).toBe(false);
    expect(showPrintDdtButton({ ...outgoing, isLocked: false })).toBe(false);
  });

  test('a supplier-to-customer dropship prints with a first-move partner', () => {
    const dropship: DdtPrintPickingInput = {
      ...outgoing,
      pickingTypeCode: 'dropship',
      locationUsage: 'supplier',
      locationDestUsage: 'customer',
    };
    expect(showPrintDdtButton(dropship)).toBe(true);
    expect(showPrintDdtButton({ ...dropship, movePartnerIds: [] })).toBe(false);
    expect(showPrintDdtButton({ ...dropship, movePartnerIds: [null] })).toBe(false);
    expect(showPrintDdtButton({ ...dropship, locationUsage: 'internal' })).toBe(false);
    expect(showPrintDdtButton({ ...dropship, locationDestUsage: 'internal' })).toBe(false);
  });

  test('an internal picking without the dropship locations prints nothing', () => {
    expect(showPrintDdtButton({ ...outgoing, pickingTypeCode: 'internal' })).toBe(false);
  });
});

describe('_get_dtt_ir_seq_vals (:62-69)', () => {
  test('the prefix is the sequence code followed by DDT', () => {
    expect(getDdtSequenceVals('Main Warehouse', 'OUT')).toEqual({
      name: 'Main Warehouse Sequence OUT',
      prefix: 'OUTDDT',
    });
  });

  test('without a warehouse the name drops it', () => {
    expect(getDdtSequenceVals(null, 'OUT')).toEqual({
      name: 'Sequence OUT',
      prefix: 'OUTDDT',
    });
    expect(getDdtSequenceVals(undefined, 'OUT').name).toBe('Sequence OUT');
  });

  test('an existing but unnamed warehouse keeps its (empty) name', () => {
    expect(getDdtSequenceVals('', 'OUT').name).toBe(' Sequence OUT');
  });
});

describe('stock.picking.type.create (:71-87)', () => {
  const base = {
    companyCountryCode: 'IT',
    pickingTypeCode: 'outgoing',
    sequenceCode: 'OUT',
    warehouseName: 'Main Warehouse',
    companyId: 7,
  };

  test('an Italian outgoing type without a DDT sequence gets one', () => {
    expect(ddtSequenceCreateValues(base)).toEqual({
      name: 'Main Warehouse Sequence OUT',
      prefix: 'OUTDDT',
      padding: 5,
      companyId: 7,
      implementation: 'no_gap',
    });
  });

  test('only Italian outgoing types without an existing sequence qualify', () => {
    expect(ddtSequenceCreateValues({ ...base, companyCountryCode: 'FR' })).toBeNull();
    expect(ddtSequenceCreateValues({ ...base, pickingTypeCode: 'incoming' })).toBeNull();
    expect(ddtSequenceCreateValues({ ...base, ddtSequenceId: 3 })).toBeNull();
    // A falsy stored id counts as absent, like Odoo's `not vals[...]`.
    expect(ddtSequenceCreateValues({ ...base, ddtSequenceId: 0 })?.prefix).toBe('OUTDDT');
  });

  test('the sequence code falls back to the sequence prefix', () => {
    expect(
      ddtSequenceCreateValues({
        ...base,
        sequenceCode: null,
        sequenceId: 9,
        sequencePrefix: 'IN',
      })?.prefix,
    ).toBe('INDDT');
  });

  test('a missing sequence code is an error, like the Odoo KeyError', () => {
    expect(() => ddtSequenceCreateValues({ ...base, sequenceCode: null })).toThrow(
      'sequence_code is required',
    );
  });
});

describe('_action_done numbering (:51-54)', () => {
  test('only pickings whose type has a DDT sequence are numbered, in order', () => {
    expect(
      selectDdtNumberPickings([
        { pickingId: 1, ddtSequenceId: 5 },
        { pickingId: 2, ddtSequenceId: null },
        { pickingId: 3, ddtSequenceId: 6 },
      ]),
    ).toEqual([
      { pickingId: 1, ddtSequenceId: 5 },
      { pickingId: 3, ddtSequenceId: 6 },
    ]);
  });
});

describe('_create_picking_seq post-init hook (__init__.py:6-15)', () => {
  test('one no-gap sequence per outgoing picking type, with the hook name', () => {
    expect(
      postInitDdtSequenceValues([
        { pickingTypeId: 1, sequenceCode: 'OUT', warehouseName: 'Main Warehouse', companyId: 7 },
        { pickingTypeId: 2, sequenceCode: 'PICK', warehouseName: 'Shop', companyId: 8 },
      ]),
    ).toEqual([
      {
        pickingTypeId: 1,
        name: 'Main Warehouse  Sequence  OUT',
        prefix: 'OUTDDT',
        padding: 5,
        companyId: 7,
        implementation: 'no_gap',
      },
      {
        pickingTypeId: 2,
        name: 'Shop  Sequence  PICK',
        prefix: 'PICKDDT',
        padding: 5,
        companyId: 8,
        implementation: 'no_gap',
      },
    ]);
  });
});
