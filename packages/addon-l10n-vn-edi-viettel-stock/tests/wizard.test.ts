import { describe, expect, test } from 'bun:test';

import {
  requiredTemplateFieldsError,
  sendToSinvoiceAction,
  sinvoiceJsonFileName,
  templateFieldLines,
  transferNoteDefaults,
} from '../index';

// Odoo source: odoo-old/addons/l10n_vn_edi_viettel_stock/wizard/l10n_vn_edi_send_wizard.py
// (action_send :20-58) and models/stock_picking.py
// (action_l10n_vn_send_to_sinvoice :120-171), with its test
// test_auto_population_of_fields.

describe('transferNoteDefaults', () => {
  test('picking name and warehouse names', () => {
    expect(
      transferNoteDefaults({
        pickingName: 'WH/INT/0001',
        sourceWarehouseName: 'Warehouse One',
        destinationWarehouseName: 'Warehouse Two',
      }),
    ).toEqual({
      economicContractNo: 'WH/INT/0001',
      exportAt: 'Warehouse One',
      importAt: 'Warehouse Two',
    });
  });

  test('missing warehouse names become empty strings', () => {
    expect(
      transferNoteDefaults({
        pickingName: 'WH/INT/0001',
        sourceWarehouseName: null,
        destinationWarehouseName: null,
      }),
    ).toEqual({ economicContractNo: 'WH/INT/0001', exportAt: '', importAt: '' });
  });
});

describe('templateFieldLines', () => {
  test('custom fields become wizard lines with defaults', () => {
    const defaults = transferNoteDefaults({
      pickingName: 'WH/INT/0001',
      sourceWarehouseName: 'Warehouse One',
      destinationWarehouseName: 'Warehouse Two',
    });
    expect(
      templateFieldLines(
        [
          { keyTag: 'economicContractNo', keyLabel: 'Economic Contract No.' },
          { keyTag: 'exportAt', keyLabel: 'Export Warehouse', isSeller: true },
          { keyTag: 'importAt', keyLabel: 'Import Warehouse', isRequired: true },
          { keyTag: 'unknown', keyLabel: 'Unknown', valueType: 'number' },
        ],
        defaults,
      ),
    ).toEqual([
      {
        keyTag: 'economicContractNo',
        keyLabel: 'Economic Contract No.',
        value: 'WH/INT/0001',
        valueType: 'text',
        isRequired: false,
        isSeller: false,
      },
      {
        keyTag: 'exportAt',
        keyLabel: 'Export Warehouse',
        value: 'Warehouse One',
        valueType: 'text',
        isRequired: false,
        isSeller: true,
      },
      {
        keyTag: 'importAt',
        keyLabel: 'Import Warehouse',
        value: 'Warehouse Two',
        valueType: 'text',
        isRequired: true,
        isSeller: false,
      },
      {
        keyTag: 'unknown',
        keyLabel: 'Unknown',
        value: '',
        valueType: 'number',
        isRequired: false,
        isSeller: false,
      },
    ]);
  });
});

describe('requiredTemplateFieldsError', () => {
  test('required fields without a value are listed', () => {
    expect(
      requiredTemplateFieldsError([
        { isRequired: true, value: null, keyLabel: 'Economic Contract No.' },
        { isRequired: true, value: 'filled', keyLabel: 'Filled' },
        { isRequired: false, value: '', keyLabel: 'Optional' },
        { isRequired: true, value: '', keyLabel: 'Import Warehouse' },
      ]),
    ).toBe(
      'The following required fields must be filled in:\n- Economic Contract No.\n- Import Warehouse',
    );
  });

  test('nothing missing means no error', () => {
    expect(
      requiredTemplateFieldsError([{ isRequired: true, value: 'x', keyLabel: 'X' }]),
    ).toBeNull();
  });
});

describe('sinvoiceJsonFileName', () => {
  test('slashes of the picking name are replaced', () => {
    expect(sinvoiceJsonFileName('WH/INT/0001')).toBe('WH_INT_0001_sinvoice.json');
  });
});

describe('sendToSinvoiceAction', () => {
  test('the wizard window action', () => {
    expect(sendToSinvoiceAction(12)).toEqual({
      name: 'Send to SInvoice',
      type: 'ir.actions.act_window',
      view_type: 'form',
      view_mode: 'form',
      res_model: 'l10n_vn_edi_viettel_stock.send_wizard',
      res_id: 12,
      target: 'new',
    });
  });
});
