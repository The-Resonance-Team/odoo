// Pure port of Odoo 20 project_stock picking actions on project.project.
// Source: odoo-old/addons/project_stock/models/project_project.py (pinned
// 67611077d3ee)
//   action_open_deliveries   :10-12
//   action_open_receipts     :14-16
//   action_open_all_pickings :18-20
//   _get_picking_action      :22-45
// The action's help is rendered from stock.help_message_template by the ORM
// (:40-44) and opening the action stays in the caller; the help text is an
// input here.

import type { DomainLeaf } from '@odoo/addon-project';
import type { PickingTypeRef } from '@odoo/addon-stock';

/** The stock.picking.type fields the action reads: only its code (:25-29). */
export type PickingTypeCode = Pick<PickingTypeRef, 'code'>;

export interface PickingActionInput {
  /** The translated action name: 'From WH', 'To WH' or 'Stock Moves'. */
  readonly actionName: string;
  /** `self.id`. */
  readonly projectId: bigint;
  /** `self.partner_id`; null when the many2one is empty. */
  readonly partnerId: bigint | null;
  /** The picking type to restrict to, or null for every picking. */
  readonly pickingType: PickingTypeCode | null;
  /** The rendered stock.help_message_template, or null when not rendered. */
  readonly help: string | null;
}

/** The window action values `_get_picking_action` returns (:33-45). */
export interface PickingActionValues {
  readonly name: string;
  readonly type: 'ir.actions.act_window';
  readonly res_model: 'stock.picking';
  readonly view_mode: string;
  readonly domain: readonly DomainLeaf[];
  readonly context: Readonly<Record<string, unknown>>;
  readonly help: string | null;
}

/**
 * `_get_picking_action` domain (:23-26): the project's pickings, and only the
 * given picking type's code when one is set. Odoo's `Domain` object is a list
 * of leaves here; the ORM evaluation stays in the caller.
 */
export function computePickingDomain(
  projectId: bigint,
  pickingType: PickingTypeCode | null,
): DomainLeaf[] {
  const domain: DomainLeaf[] = [{ field: 'project_id', operator: '=', value: projectId }];
  if (pickingType) {
    domain.push({ field: 'picking_type_id.code', operator: '=', value: pickingType.code });
  }
  return domain;
}

/**
 * `_get_picking_action` context (:24-29): the project default, the restricted
 * picking type code and, for deliveries, the project customer. Odoo reads
 * `self.partner_id.id`, which is `False` on an empty many2one; the port keeps
 * that as `false` for a null partner id.
 */
export function computePickingContext(
  input: Pick<PickingActionInput, 'projectId' | 'partnerId' | 'pickingType'>,
): Record<string, unknown> {
  const context: Record<string, unknown> = { default_project_id: input.projectId };
  const pickingType = input.pickingType;
  if (pickingType) {
    context.restricted_picking_type_code = pickingType.code;
    if (pickingType.code === 'outgoing') {
      context.default_partner_id = input.partnerId ?? false;
    }
  }
  return context;
}

/**
 * `_get_picking_action` view mode (:30-32): activities are shown for every
 * action except deliveries.
 */
export function computePickingViewMode(pickingType: PickingTypeCode | null): string {
  const viewMode = 'list,kanban,form,calendar';
  return pickingType?.code === 'outgoing' ? viewMode : `${viewMode},activity`;
}

/**
 * `_get_picking_action` (:22-45): the window action values of one project
 * picking action. `action_open_deliveries` (:10-12) is the outgoing action
 * titled 'From WH', `action_open_receipts` (:14-16) the incoming one titled
 * 'To WH' and `action_open_all_pickings` (:18-20) the unrestricted one titled
 * 'Stock Moves'.
 */
export function buildPickingAction(input: PickingActionInput): PickingActionValues {
  return {
    name: input.actionName,
    type: 'ir.actions.act_window',
    res_model: 'stock.picking',
    view_mode: computePickingViewMode(input.pickingType),
    domain: computePickingDomain(input.projectId, input.pickingType),
    context: computePickingContext(input),
    help: input.help,
  };
}
