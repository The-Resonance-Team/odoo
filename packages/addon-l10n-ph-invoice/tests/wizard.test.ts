import { describe, expect, test } from 'bun:test';

import {
  autopopulateWizardLineIds,
  checkCanModify,
  checkDocumentFields,
  checkScopeInputs,
  computeAvailableFilters,
  documentCompanyCurrency,
  getDocument,
  linesHaveAppliedPrivileges,
  wizardLineDisplay,
} from '@odoo/addon-l10n-ph-invoice';

// Ported from odoo-old/addons/l10n_ph_invoice/wizard/l10n_ph_discount_privilege_wizard.py.

describe('_check_document_fields (wizard:119-142)', () => {
  const input = {
    documentFields: ['move_id', 'order_id'],
    labels: { move_id: 'Move', order_id: 'Order' },
    values: {} as Record<string, unknown>,
  };

  test('no document field', () => {
    // test_create_without_document_field_raises_error (test file:1060-1063).
    expect(checkDocumentFields(input)).toBe(
      'You must set one of the following fields to use this wizard: Move, Order.',
    );
  });

  test('more than one document field', () => {
    expect(checkDocumentFields({ ...input, values: { move_id: 1, order_id: 2 } })).toBe(
      'Only one of Move, Order can be set on the same wizard.',
    );
  });

  test('exactly one is accepted', () => {
    expect(checkDocumentFields({ ...input, values: { move_id: 1 } })).toBeNull();
  });
});

describe('_get_document (wizard:109-117)', () => {
  test('the first set field, else the first field value', () => {
    expect(getDocument(['move_id', 'order_id'], { order_id: 5 })).toBe(5);
    expect(getDocument(['move_id', 'order_id'], { move_id: 3, order_id: 5 })).toBe(3);
    expect(getDocument(['move_id', 'order_id'], {})).toBeUndefined();
  });
});

describe('create autopopulation (wizard:144-160)', () => {
  test('product invoice lines except discount lines', () => {
    expect(
      autopopulateWizardLineIds({
        hasLineIds: false,
        moveId: 1,
        invoiceLines: [
          { id: 1, displayType: 'product' },
          { id: 2, displayType: 'line_section' },
          { id: 3, displayType: 'discount' },
          { id: 4, displayType: 'product' },
        ],
        discountLineIds: [3],
      }),
    ).toEqual([1, 4]);
  });

  test('nothing when line_ids is given or there is no move', () => {
    const input = {
      moveId: 1,
      invoiceLines: [{ id: 1, displayType: 'product' }],
      discountLineIds: [],
    };
    expect(autopopulateWizardLineIds({ ...input, hasLineIds: true })).toBeNull();
    expect(autopopulateWizardLineIds({ ...input, hasLineIds: false, moveId: null })).toBeNull();
  });
});

describe('_check_can_modify (wizard:211-220)', () => {
  test('only draft customer invoices and credit notes', () => {
    expect(checkCanModify({ hasMove: true, state: 'draft', moveType: 'out_invoice' })).toBeNull();
    // test_cannot_modify_on_posted_invoice (test file:1066-1077).
    expect(checkCanModify({ hasMove: true, state: 'posted', moveType: 'out_invoice' })).toBe(
      'Discount privileges can only be modified on draft customer invoices and credit notes.',
    );
    expect(checkCanModify({ hasMove: true, state: 'draft', moveType: 'in_invoice' })).toBe(
      'Discount privileges can only be modified on draft customer invoices and credit notes.',
    );
  });
});

describe('_check_scope_inputs (wizard:222-227)', () => {
  test('the selected scope needs at least one value', () => {
    // test_apply_requires_scope_selection (test file:446-453).
    expect(checkScopeInputs({ applyOn: 'product_category', categoryIds: [], productIds: [] })).toBe(
      'Please select at least one product category.',
    );
    expect(checkScopeInputs({ applyOn: 'product', categoryIds: [], productIds: [] })).toBe(
      'Please select at least one product.',
    );
    expect(checkScopeInputs({ applyOn: 'all', categoryIds: [], productIds: [] })).toBeNull();
    expect(checkScopeInputs({ applyOn: 'product', categoryIds: [], productIds: [1] })).toBeNull();
  });
});

describe('_compute_l10n_ph_document_company_currency (wizard:65-69)', () => {
  test('the document values, else the environment company', () => {
    expect(
      documentCompanyCurrency({
        documentCompanyId: 2,
        documentCurrencyId: 3,
        fallbackCompanyId: 1,
        fallbackCurrencyId: 1,
      }),
    ).toEqual({ companyId: 2, currencyId: 3 });
    expect(
      documentCompanyCurrency({
        documentCompanyId: false,
        documentCurrencyId: false,
        fallbackCompanyId: 1,
        fallbackCurrencyId: 1,
      }),
    ).toEqual({ companyId: 1, currencyId: 1 });
  });
});

describe('_compute_available_filters (wizard:78-86)', () => {
  test('distinct products and categories of the lines', () => {
    expect(
      computeAvailableFilters([
        { productId: 1, categoryId: 10 },
        { productId: 1, categoryId: 10 },
        { productId: 2, categoryId: 11 },
        { productId: false, categoryId: false },
      ]),
    ).toEqual({ productIds: [1, 2], categoryIds: [10, 11] });
  });
});

describe('_compute_has_applied_privileges (wizard:71-76)', () => {
  test('any line with an applied privilege', () => {
    expect(linesHaveAppliedPrivileges([{ hasAppliedDiscountPrivilege: false }])).toBe(false);
    expect(
      linesHaveAppliedPrivileges([
        { hasAppliedDiscountPrivilege: false },
        { hasAppliedDiscountPrivilege: true },
      ]),
    ).toBe(true);
  });
});

describe('wizard line display (wizard:363-373)', () => {
  test('label and product category of the source', () => {
    expect(wizardLineDisplay({ label: 'Line A', productCategoryId: 10 })).toEqual({
      name: 'Line A',
      categoryId: 10,
    });
    expect(wizardLineDisplay(null)).toEqual({ name: '', categoryId: null });
  });
});
