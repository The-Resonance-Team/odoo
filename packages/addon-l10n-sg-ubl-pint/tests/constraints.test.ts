import { describe, expect, test } from 'bun:test';

import {
  SG_TAX_CATEGORIES,
  pintSgExportInvoiceConstraintsNew,
  type PintSgSupplierRef,
} from '@odoo/addon-l10n-sg-ubl-pint';

// Odoo 20 source: odoo-old/addons/l10n_sg_ubl_pint/models/account_edi_xml_pint_sg.py:68-88.
// The supplier is company_1_data of tests/expected_xmls/invoice.xml.

const SUPPLIER: PintSgSupplierRef = {
  displayName: 'company_1_data',
  street: 'Tyersall Avenue',
  zip: '248048',
};

/** One cac:TaxTotal with a TaxCategory per code. */
function taxTotal(...codes: string[]) {
  return {
    'cac:TaxSubtotal': codes.map((code) => ({
      'cac:TaxCategory': [{ 'cbc:ID': { _text: code } }],
    })),
  };
}

describe('PINT SG export constraints (_export_invoice_constraints_new)', () => {
  test('the parent constraints are kept and not mutated', () => {
    const baseConstraints = { another: 'kept' };
    const constraints = pintSgExportInvoiceConstraintsNew({
      baseConstraints,
      taxTotalNodes: [],
      supplier: SUPPLIER,
    });
    expect(constraints).toEqual({ another: 'kept' });
    expect(constraints).not.toBe(baseConstraints);
  });

  test('a missing parent dict is not an error', () => {
    expect(pintSgExportInvoiceConstraintsNew({ taxTotalNodes: [], supplier: SUPPLIER })).toEqual(
      {},
    );
  });

  test('an address-requiring category with a full address sets both keys to null', () => {
    expect(
      pintSgExportInvoiceConstraintsNew({ taxTotalNodes: [taxTotal('SR')], supplier: SUPPLIER }),
    ).toEqual({
      sg_seller_street_addr_required: null,
      sg_seller_post_code_required: null,
    });
  });

  test('a missing street reports the Street field', () => {
    const constraints = pintSgExportInvoiceConstraintsNew({
      taxTotalNodes: [taxTotal('SR')],
      supplier: { ...SUPPLIER, street: null },
    });
    expect(constraints['sg_seller_street_addr_required']).toBe(
      "The field 'Street' is required on 'company_1_data'.",
    );
    expect(constraints['sg_seller_post_code_required']).toBeNull();
  });

  test('a missing post code reports the Zip field', () => {
    const constraints = pintSgExportInvoiceConstraintsNew({
      taxTotalNodes: [taxTotal('ZR')],
      supplier: { ...SUPPLIER, zip: '' },
    });
    expect(constraints['sg_seller_post_code_required']).toBe(
      "The field 'Zip' is required on 'company_1_data'.",
    );
    expect(constraints['sg_seller_street_addr_required']).toBeNull();
  });

  test('NA requires the address, NG and OS do not', () => {
    expect(
      pintSgExportInvoiceConstraintsNew({
        taxTotalNodes: [taxTotal('NA')],
        supplier: { ...SUPPLIER, street: null, zip: null },
      }),
    ).toEqual({
      sg_seller_street_addr_required: "The field 'Street' is required on 'company_1_data'.",
      sg_seller_post_code_required: "The field 'Zip' is required on 'company_1_data'.",
    });
    for (const code of ['NG', 'OS']) {
      expect(
        pintSgExportInvoiceConstraintsNew({ taxTotalNodes: [taxTotal(code)], supplier: SUPPLIER }),
      ).toEqual({});
    }
  });

  test('a category outside the SG set is reported', () => {
    for (const code of ['O', 'ZZ', 'SA']) {
      expect(
        pintSgExportInvoiceConstraintsNew({ taxTotalNodes: [taxTotal(code)], supplier: SUPPLIER }),
      ).toEqual({
        sg_vat_category_required:
          'You must set a Singaporean tax category on each taxes of the invoice.',
      });
    }
  });

  test('every SG category is accepted', () => {
    for (const code of SG_TAX_CATEGORIES) {
      const constraints = pintSgExportInvoiceConstraintsNew({
        taxTotalNodes: [taxTotal(code)],
        supplier: SUPPLIER,
      });
      expect(constraints).not.toHaveProperty('sg_vat_category_required');
    }
  });

  test('later subtotals overwrite the earlier address keys (dict assignment)', () => {
    const constraints = pintSgExportInvoiceConstraintsNew({
      taxTotalNodes: [taxTotal('SR'), taxTotal('NA')],
      supplier: SUPPLIER,
    });
    expect(constraints['sg_seller_street_addr_required']).toBeNull();
    const missing = pintSgExportInvoiceConstraintsNew({
      taxTotalNodes: [taxTotal('SR')],
      supplier: { ...SUPPLIER, street: null },
    });
    expect(missing['sg_seller_street_addr_required']).toBe(
      "The field 'Street' is required on 'company_1_data'.",
    );
  });

  test('a tax total without subtotal iterates nothing', () => {
    expect(pintSgExportInvoiceConstraintsNew({ taxTotalNodes: [{}], supplier: SUPPLIER })).toEqual(
      {},
    );
  });

  test('a missing category id counts as a non-SG category', () => {
    expect(
      pintSgExportInvoiceConstraintsNew({
        taxTotalNodes: [{ 'cac:TaxSubtotal': [{ 'cac:TaxCategory': [{}] }] }],
        supplier: SUPPLIER,
      }),
    ).toEqual({
      sg_vat_category_required:
        'You must set a Singaporean tax category on each taxes of the invoice.',
    });
  });
});
