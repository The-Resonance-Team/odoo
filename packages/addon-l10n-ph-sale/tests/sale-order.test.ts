import { describe, expect, test } from 'bun:test';

import {
  discountPrivilegeWizardAction,
  discountPrivilegeWizardValues,
  hasDiscountPrivilege,
} from '@odoo/addon-l10n-ph-sale';

/**
 * Mirrors l10n_ph_sale/tests/test_discount_privilege_wizard.py
 * (test_state_guards_and_button_visibility) and models/sale_order.py.
 */

interface Line {
  readonly displayType: string;
  readonly hasDiscountPrivilege: boolean;
}

const productLine = (hasPrivilege: boolean): Line => ({
  displayType: '',
  hasDiscountPrivilege: hasPrivilege,
});
const section = (hasPrivilege: boolean): Line => ({
  displayType: 'line_section',
  hasDiscountPrivilege: hasPrivilege,
});
const note = (hasPrivilege: boolean): Line => ({
  displayType: 'line_note',
  hasDiscountPrivilege: hasPrivilege,
});

describe('hasDiscountPrivilege (sale_order.py:13-20)', () => {
  test('a draft order without a privileged line does not advertise the button', () => {
    expect(hasDiscountPrivilege({ state: 'draft', lines: [productLine(false)] })).toBe(false);
  });

  test('a draft order with one privileged line does', () => {
    expect(
      hasDiscountPrivilege({
        state: 'draft',
        lines: [productLine(false), productLine(true), productLine(false)],
      }),
    ).toBe(true);
  });

  test('sent orders remain modifiable', () => {
    expect(hasDiscountPrivilege({ state: 'sent', lines: [productLine(true)] })).toBe(true);
  });

  test('confirmed and cancelled orders no longer advertise it', () => {
    for (const state of ['sale', 'done', 'cancel']) {
      expect(hasDiscountPrivilege({ state, lines: [productLine(true)] })).toBe(false);
    }
  });

  test('only non-section, non-note lines count', () => {
    expect(hasDiscountPrivilege({ state: 'draft', lines: [section(true), note(true)] })).toBe(
      false,
    );
    expect(
      hasDiscountPrivilege({
        state: 'draft',
        lines: [section(true), productLine(true), note(true)],
      }),
    ).toBe(true);
  });
});

describe('discountPrivilegeWizardValues (sale_order.py:24-26)', () => {
  test('the button creates the wizard anchored on the order', () => {
    expect(discountPrivilegeWizardValues(42)).toEqual({ order_id: 42 });
  });
});

describe('discountPrivilegeWizardAction (sale_order.py:22-30, ir_ui_view.py:3324-3344)', () => {
  test('opens the created wizard form in a new dialog', () => {
    expect(
      discountPrivilegeWizardAction({
        wizardId: 7,
        context: { active_model: 'sale.order' },
      }),
    ).toEqual({
      type: 'ir.actions.act_window',
      resModel: 'l10n_ph.discount.privilege.wizard',
      target: 'new',
      context: { active_model: 'sale.order' },
      views: [[false, 'form']],
      resId: 7,
      name: 'Discount Privilege',
    });
  });

  test('the context is copied like dict(env.context), and defaults to empty', () => {
    const context = { active_model: 'sale.order' };
    const action = discountPrivilegeWizardAction({ wizardId: 7, context });
    expect(action.context).toEqual(context);
    expect(action.context).not.toBe(context);
    expect(discountPrivilegeWizardAction({ wizardId: 7 }).context).toEqual({});
  });
});
