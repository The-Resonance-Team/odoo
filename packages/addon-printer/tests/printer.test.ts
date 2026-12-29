import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_DO_NOT_ASK_AGAIN,
  DEFAULT_PRINTER_TYPE,
  PRINTER_TYPE_LABELS,
  PRINTER_TYPES,
  computePrinterDisplayName,
  filterCachedPrinterIds,
} from '../index';

// Odoo 20 source: odoo-old/addons/printer/models/printer.py
//   type selection/default :12-17
//   _compute_display_name  :19-27
// Odoo 20 source: odoo-old/addons/printer/wizard/select_printers_wizard.py
//   do_not_ask_again :15-21
// Odoo 20 source: odoo-old/addons/printer/models/ir_actions_report.py
//   get_select_printer_wizard :123-159

describe('printer defaults', () => {
  test('printer type default and labels match Odoo selection', () => {
    expect(DEFAULT_PRINTER_TYPE).toBe('zpl');
    expect(PRINTER_TYPES).toEqual(['zpl', 'epos']);
    expect(PRINTER_TYPE_LABELS).toEqual({ zpl: 'ZPL', epos: 'ePOS' });
  });

  test('wizard do_not_ask_again defaults to false', () => {
    expect(DEFAULT_DO_NOT_ASK_AGAIN).toBe(false);
  });
});

describe('computePrinterDisplayName', () => {
  test('returns raw name without formatted_display_name context', () => {
    expect(computePrinterDisplayName({ name: 'Zebra ZD421', type: 'zpl' })).toBe('Zebra ZD421');
    expect(
      computePrinterDisplayName({ name: 'TM-m30', type: 'epos', formattedDisplayName: false }),
    ).toBe('TM-m30');
  });

  test('prefixes type label with formatted_display_name context', () => {
    expect(
      computePrinterDisplayName({ name: 'Zebra ZD421', type: 'zpl', formattedDisplayName: true }),
    ).toBe('ZPL - Zebra ZD421');
    expect(
      computePrinterDisplayName({ name: 'TM-m30', type: 'epos', formattedDisplayName: true }),
    ).toBe('ePOS - TM-m30');
  });
});

describe('filterCachedPrinterIds', () => {
  test('keeps only cached ids still available, in available order', () => {
    // get_select_printer_wizard filters report.printer_ids by selected ids.
    const cached = { selectedPrinters: [{ id: 2 }, { id: 99 }, { id: 1 }] };
    expect(filterCachedPrinterIds(cached, [1, 2, 3])).toEqual([1, 2]);
  });

  test('missing or empty cache selects nothing', () => {
    expect(filterCachedPrinterIds(null, [1, 2])).toEqual([]);
    expect(filterCachedPrinterIds(undefined, [1, 2])).toEqual([]);
    expect(filterCachedPrinterIds({}, [1, 2])).toEqual([]);
    expect(filterCachedPrinterIds({ selectedPrinters: [] }, [1, 2])).toEqual([]);
  });

  test('ignores malformed cache entries', () => {
    const cached = {
      selectedPrinters: [{ id: 2 }, { id: undefined as unknown as number }, {} as { id: number }],
    };
    expect(filterCachedPrinterIds(cached, [1, 2])).toEqual([2]);
  });
});
