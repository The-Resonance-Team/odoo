/**
 * Sale-order side of the Philippine discount-privilege bridge.
 *
 * Source: l10n_ph_sale/models/sale_order.py:9-30, with the action payload
 * shape of odoo-old/odoo/addons/base/models/ir_ui_view.py:3324-3344.
 */

/** One `sale.order.line` as the order-level compute reads it. */
export interface OrderLinePrivilegeState {
  /** `display_type`: '' for a product line, 'line_section' or 'line_note'. */
  readonly displayType: string;
  /** `l10n_ph_discount_privilege_id` is set on the line. */
  readonly hasDiscountPrivilege: boolean;
}

export interface HasDiscountPrivilegeInput {
  /** `sale.order.state`. */
  readonly state: string;
  /** `order.order_line`, in order. */
  readonly lines: readonly OrderLinePrivilegeState[];
}

/**
 * `_compute_l10n_ph_has_discount_privilege` (sale_order.py:13-20): a draft or
 * sent order has a discount privilege when at least one non-section, non-note
 * line carries one. Confirmed and cancelled orders never advertise it.
 */
export function hasDiscountPrivilege(input: HasDiscountPrivilegeInput): boolean {
  if (input.state !== 'draft' && input.state !== 'sent') return false;
  return input.lines.some((line) => !line.displayType && line.hasDiscountPrivilege);
}

/** The values `action_open_discount_privilege_wizard` creates the wizard with. */
export interface DiscountPrivilegeWizardValues {
  readonly order_id: number;
}

/** The wizard create values of the button (sale_order.py:24-26). */
export function discountPrivilegeWizardValues(orderId: number): DiscountPrivilegeWizardValues {
  return { order_id: orderId };
}

/** The act_window action the button returns (ir_ui_view.py:3324-3344). */
export interface DiscountPrivilegeWizardAction {
  readonly type: 'ir.actions.act_window';
  readonly resModel: 'l10n_ph.discount.privilege.wizard';
  readonly target: 'new';
  readonly context: Readonly<Record<string, unknown>>;
  readonly views: readonly (readonly [false, 'form'])[];
  readonly resId: number;
  readonly name: string;
}

export interface DiscountPrivilegeWizardActionInput {
  /** `wizard.id`; the button always acts on the one wizard it created. */
  readonly wizardId: number;
  /** `env.context`; Odoo copies it into the action. */
  readonly context?: Readonly<Record<string, unknown>>;
}

/**
 * The action of `action_open_discount_privilege_wizard` (sale_order.py:22-30):
 * `_get_records_action` on the just-created wizard with `target="new"` and
 * `name="Discount Privilege"`. A single record yields the form view and its
 * res_id. The English source string is returned; the `env._` translation is
 * the caller's.
 */
export function discountPrivilegeWizardAction(
  input: DiscountPrivilegeWizardActionInput,
): DiscountPrivilegeWizardAction {
  return {
    type: 'ir.actions.act_window',
    resModel: 'l10n_ph.discount.privilege.wizard',
    target: 'new',
    context: { ...input.context },
    views: [[false, 'form']],
    resId: input.wizardId,
    name: 'Discount Privilege',
  };
}
