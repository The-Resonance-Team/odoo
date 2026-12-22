import { describe, expect, test } from 'bun:test';

import {
  planApplyPrivileges,
  planRemoveAllPrivileges,
  previewWizardLine,
} from '@odoo/addon-l10n-ph-invoice';
import type {
  PlanApplyInput,
  PrivilegeApplication,
  TaxRecord,
  WizardLineSource,
} from '@odoo/addon-l10n-ph-invoice';

import { exemptTax, standardTax } from './helpers';

// Ported from odoo-old/addons/l10n_ph_invoice/wizard/l10n_ph_discount_privilege_wizard.py.

const source = (overrides: Partial<WizardLineSource> = {}): WizardLineSource => ({
  productId: 10,
  productCategoryId: 20,
  taxIds: [],
  originalTaxIds: [],
  priceUnit: 100,
  originalPriceUnit: 0,
  discount: 0,
  originalDiscount: 0,
  appliedPrivilegeId: null,
  ...overrides,
});

const privilege = (overrides: Partial<PrivilegeApplication> = {}): PrivilegeApplication => ({
  id: 7,
  name: 'Senior Citizen',
  discountType: 'sc',
  discountAmount: 0.2,
  appliedCategoryIds: [],
  fiscalPosition: null,
  ...overrides,
});

const DRAFT = { hasMove: true, state: 'draft', moveType: 'out_invoice' } as const;

const applyInput = (overrides: Partial<PlanApplyInput> = {}): PlanApplyInput => ({
  move: DRAFT,
  applyOn: 'all',
  categoryIds: [],
  scopeCategoryIds: [],
  productIds: [],
  selectedPrivilege: privilege(),
  taxById: new Map<number, TaxRecord>(),
  lines: [{ lineId: 1, source: source(), remove: false }],
  ...overrides,
});

describe('_compute_preview_fields (wizard:375-397)', () => {
  const applied = privilege({ id: 8 });
  const preview = (overrides: Record<string, unknown> = {}) => ({
    source: {
      productId: 10,
      productCategoryId: 20,
      prePrivilegeTaxIds: [],
      appliedPrivilege: applied,
    },
    selectedPrivilege: null,
    applyOn: 'all' as const,
    scopeCategoryIds: [],
    scopeProductIds: [],
    remove: false,
    grossPriceSubtotal: 100,
    ...overrides,
  });

  test('without a selection the applied privilege is previewed', () => {
    // test_preview_reflects_applied_and_selected_privilege (test file:632-656).
    expect(previewWizardLine(preview())).toEqual({
      hasDiscountPrivilege: true,
      hasAppliedDiscountPrivilege: true,
      discount: 20,
      discountAmount: 20,
    });
  });

  test('a selected privilege projects its own discount', () => {
    expect(
      previewWizardLine(preview({ selectedPrivilege: privilege({ discountAmount: 0.3 }) })),
    ).toEqual({
      hasDiscountPrivilege: true,
      hasAppliedDiscountPrivilege: true,
      discount: 30,
      discountAmount: 30,
    });
  });

  test('a removal-marked line previews nothing', () => {
    expect(previewWizardLine(preview({ remove: true }))).toEqual({
      hasDiscountPrivilege: false,
      hasAppliedDiscountPrivilege: false,
      discount: 0,
      discountAmount: 0,
    });
  });

  test('a selected privilege outside the category restriction falls back', () => {
    expect(
      previewWizardLine(
        preview({
          selectedPrivilege: privilege({ appliedCategoryIds: [99] }),
        }),
      ),
    ).toEqual({
      hasDiscountPrivilege: true,
      hasAppliedDiscountPrivilege: true,
      discount: 20,
      discountAmount: 20,
    });
  });
});

describe('action_confirm (wizard:229-296)', () => {
  test('applies the privilege with its statutory discount', () => {
    const plan = planApplyPrivileges(applyInput());
    expect(plan.error).toBeNull();
    expect(plan.applied).toBe(true);
    expect(plan.lines).toEqual([
      {
        lineId: 1,
        action: 'apply',
        write: {
          privilegeId: 7,
          priceUnit: 100,
          originalPriceUnit: 0,
          taxIds: [],
          originalTaxIds: [],
          discount: 20,
          originalDiscount: 0,
        },
      },
    ]);
  });

  test('maps the taxes and adapts the unit through the fiscal position', () => {
    // test_fp_privilege_on_standard_vat (test file:514-548).
    const taxById = new Map<number, TaxRecord>([
      [12, { ...standardTax(12), fiscalPositionIds: [] }],
      [0, { ...exemptTax(0), fiscalPositionIds: [] }],
    ]);
    const plan = planApplyPrivileges(
      applyInput({
        selectedPrivilege: privilege({
          fiscalPosition: { id: 1, taxMap: new Map([[12, [0]]]) },
        }),
        taxById,
        documentTaxMode: 'tax_included',
        lines: [
          {
            lineId: 1,
            source: source({ priceUnit: 750, taxIds: [12], discount: 10 }),
            remove: false,
          },
        ],
      }),
    );
    expect(plan.error).toBeNull();
    expect(plan.lines[0]!.write).toEqual({
      privilegeId: 7,
      priceUnit: expect.closeTo(669.64, 2),
      originalPriceUnit: 750,
      taxIds: [0],
      originalTaxIds: [12],
      discount: 20,
      originalDiscount: 10,
    });
  });

  test('a removal-marked line restores the pre-privilege values', () => {
    // test_wizard_remove_line_then_cancel_then_confirm (test file:224-260).
    const plan = planApplyPrivileges(
      applyInput({
        selectedPrivilege: null,
        lines: [
          {
            lineId: 1,
            source: source({
              appliedPrivilegeId: 7,
              priceUnit: 80,
              originalPriceUnit: 100,
              taxIds: [0],
              originalTaxIds: [12],
              discount: 20,
              originalDiscount: 10,
            }),
            remove: true,
          },
        ],
      }),
    );
    expect(plan.error).toBeNull();
    expect(plan.lines).toEqual([
      {
        lineId: 1,
        action: 'remove',
        write: {
          privilegeId: null,
          priceUnit: 100,
          originalPriceUnit: 0,
          taxIds: [12],
          originalTaxIds: [],
          discount: 10,
          originalDiscount: 0,
        },
      },
    ]);
  });

  test('a privilege matching no line is an error', () => {
    // test_confirm_with_privilege_matching_no_line_raises_error (test file:1033-1057).
    const plan = planApplyPrivileges(
      applyInput({ selectedPrivilege: privilege({ appliedCategoryIds: [99] }) }),
    );
    expect(plan.error).toBe(
      'The selected discount privilege does not apply to any line of this document. Please check the product categories set on the privilege and the taxes applied to the lines.',
    );
    expect(plan.applied).toBe(false);
  });

  test('posted documents are rejected', () => {
    // test_cannot_modify_on_posted_invoice (test file:1066-1077).
    const plan = planApplyPrivileges(
      applyInput({ move: { hasMove: true, state: 'posted', moveType: 'out_invoice' } }),
    );
    expect(plan.error).toBe(
      'Discount privileges can only be modified on draft customer invoices and credit notes.',
    );
    expect(plan.lines).toEqual([]);
  });

  test('nothing selected and nothing to remove closes without work', () => {
    expect(planApplyPrivileges(applyInput({ selectedPrivilege: null }))).toEqual({
      error: null,
      applied: false,
      lines: [],
    });
  });

  test('the scope check runs only when something is applied', () => {
    // test_apply_requires_scope_selection (test file:446-453).
    const plan = planApplyPrivileges(applyInput({ applyOn: 'product', productIds: [] }));
    expect(plan.error).toBe('Please select at least one product.');
  });
});

describe('action_remove_all (wizard:298-303)', () => {
  test('plans the restore of every privileged line', () => {
    const plan = planRemoveAllPrivileges({
      move: DRAFT,
      lines: [
        {
          lineId: 1,
          source: source({
            appliedPrivilegeId: 7,
            priceUnit: 80,
            originalPriceUnit: 100,
            originalDiscount: 10,
          }),
          remove: false,
        },
        { lineId: 2, source: source(), remove: false },
        { lineId: 3, source: null, remove: false },
      ],
    });
    expect(plan.error).toBeNull();
    expect(plan.lines.map((line) => line.action)).toEqual(['remove', 'skip', 'skip']);
    expect(plan.lines[0]!.write).toMatchObject({ privilegeId: null, priceUnit: 100, discount: 10 });
  });

  test('posted documents are rejected', () => {
    const plan = planRemoveAllPrivileges({
      move: { hasMove: true, state: 'posted', moveType: 'out_invoice' },
      lines: [],
    });
    expect(plan.error).toBe(
      'Discount privileges can only be modified on draft customer invoices and credit notes.',
    );
  });
});
