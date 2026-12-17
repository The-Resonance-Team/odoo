import { describe, expect, test } from 'bun:test';

import {
  checkRequiredFields,
  flattenMultilevelConstraints,
  invoiceConstraintsCommon,
} from '../index';

// Odoo 20 source: odoo-old/addons/account_edi_ubl_cii/models/account_edi_common.py.

describe('checkRequiredFields (account_edi_common.py:414-448)', () => {
  test('an empty record is missing', () => {
    expect(checkRequiredFields(null, 'vat')).toEqual({
      ok: false,
      fieldNames: ['vat'],
      message: null,
    });
    expect(checkRequiredFields({}, ['vat', 'siret'])).toEqual({
      ok: false,
      fieldNames: ['vat', 'siret'],
      message: null,
    });
  });

  test('one set field among the names is enough', () => {
    expect(checkRequiredFields({ vat: 'BE1', siret: '' }, ['vat', 'siret'])).toEqual({ ok: true });
  });

  test('a falsy field does not count', () => {
    expect(checkRequiredFields({ vat: '' }, 'vat')).toEqual({
      ok: false,
      fieldNames: ['vat'],
      message: null,
    });
  });

  test('the custom message is returned when given', () => {
    expect(checkRequiredFields({}, 'vat', 'VAT required')).toEqual({
      ok: false,
      fieldNames: ['vat'],
      message: 'VAT required',
    });
  });
});

describe('flattenMultilevelConstraints (account_edi_common.py:461-593)', () => {
  // Cases after account_edi_ubl_cii/tests/test_multilevel_constraints.py.
  const simpleData = {
    ubl20_supplier_name_required: "The field 'name' is required on 'res.partner'.",
    ubl20_invoice_name_required: "The field 'name' is required on 'account.invoice'.",
  };

  test('simple constraints are returned unchanged', () => {
    expect(flattenMultilevelConstraints(simpleData)).toEqual(simpleData);
  });

  test('empty nested groups are dropped', () => {
    expect(
      flattenMultilevelConstraints({
        ...simpleData,
        empty_nested_constraints: { _title: 'Empty Nested Constraints' },
      }),
    ).toEqual(simpleData);
  });

  test('deep empty groups are dropped', () => {
    expect(
      flattenMultilevelConstraints({
        ...simpleData,
        empty_nested_constraints: {
          _title: 'Empty Nested Constraints',
          deep_nested_constraints_1: { _title: 'Deep Nested Constraints 1' },
          deep_nested_constraints_2: { _title: 'Deep Nested Constraints 2' },
        },
      }),
    ).toEqual(simpleData);
  });

  test('residuals keep their order', () => {
    expect(
      flattenMultilevelConstraints({
        general_error: 'General error',
        other: { my_other: 'My other error' },
      }),
    ).toEqual({ my_other: 'My other error', general_error: 'General error' });
  });

  test('a custom residual key is honored', () => {
    expect(
      flattenMultilevelConstraints({
        _config: { residualKey: 'custom_residual_key' },
        other: { _title: 'Nested Constraints', con_1: 'Some random error' },
      }),
    ).toEqual({ other: 'Nested Constraints\n\tSome random error' });
  });

  test('complex constraints are flattened with titles', () => {
    const complexData = {
      _ignored_key: 1,
      oth_err_1: 'Some random error',
      oth_err_2: 'Some other random error',
      ubl_20: {
        _title: 'UBL 2.0 Errors',
        ubl20_supplier_name_required: "The field 'name' is required on 'res.partner'.",
        ubl20_invoice_name_required: "The field 'name' is required on 'account.invoice'.",
      },
      other_err_3: 'Something is wrong',
      important: {
        _title: 'Important Errors',
        general_important_error: 'This is a general important error',
        some_subtitle: { _title: 'Some Subtitle', error_1: 'Something is wrong with the thing' },
        some_other_subtitle: {
          _title: 'Some Other Subtitle',
          error_2: 'Something is wrong with the other thing',
        },
      },
      empty: { _title: 'Empty constraints dict' },
      _config: { residualTitle: 'Custom title for residual errors' },
    };
    expect(flattenMultilevelConstraints(complexData)).toEqual({
      ubl_20:
        "UBL 2.0 Errors\n\tThe field 'name' is required on 'res.partner'.\n\tThe field 'name' is required on 'account.invoice'.",
      important:
        'Important Errors\n\tThis is a general important error\n\tSome Subtitle\n\t\tSomething is wrong with the thing\n\tSome Other Subtitle\n\t\tSomething is wrong with the other thing',
      other:
        'Custom title for residual errors\n\tSome random error\n\tSome other random error\n\tSomething is wrong',
    });
  });

  test('custom config changes the residual key and the indentation', () => {
    const data = {
      ubl_20: { _title: 'UBL 2.0 Errors', err: 'An error' },
      oth_err: 'A residual',
      _config: {
        residualTitle: 'Custom title for residual errors',
        residualKey: 'custom_key',
        indentSuffix: '- ',
      },
    };
    expect(flattenMultilevelConstraints(data)).toEqual({
      ubl_20: '- UBL 2.0 Errors\n\t- An error',
      custom_key: '- Custom title for residual errors\n\t- A residual',
    });
  });

  test('root titles can skip the indent suffix', () => {
    expect(
      flattenMultilevelConstraints(
        { group: { _title: 'Group', err: 'An error' } },
        { indentSuffix: '- ', indentSuffixOnRootTitles: false },
      ),
    ).toEqual({ group: 'Group\n\t- An error' });
  });

  test('a group without a title throws', () => {
    expect(() => flattenMultilevelConstraints({ group: { err: 'An error' } })).toThrow(
      "Missing '_title' for multi-level constraints.",
    );
  });
});

describe('invoiceConstraintsCommon (account_edi_common.py:454-459)', () => {
  test('a real line that requires a tax and has none is an error', () => {
    expect(
      invoiceConstraintsCommon([
        { displayType: 'product', checkEdiLineTaxRequired: true, hasTaxIds: false },
      ]),
    ).toEqual({ taxOnLine: 'Each invoice line should have at least one tax.' });
  });

  test('sections, notes, lines with taxes and lines not requiring one pass', () => {
    expect(
      invoiceConstraintsCommon([
        { displayType: 'line_section', checkEdiLineTaxRequired: true, hasTaxIds: false },
        { displayType: 'line_note', checkEdiLineTaxRequired: true, hasTaxIds: false },
        { displayType: 'product', checkEdiLineTaxRequired: true, hasTaxIds: true },
        { displayType: 'product', checkEdiLineTaxRequired: false, hasTaxIds: false },
      ]),
    ).toEqual({});
  });
});
