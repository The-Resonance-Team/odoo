import { describe, expect, test } from 'bun:test';

import { buildPickingAction } from '@odoo/addon-project-stock';

import { applyWarehouseToPickingAction, selectWarehousePickingTypeId } from '../index';

// Odoo 20 source: odoo-old/addons/sale_project_stock/models/project_project.py
//   _get_picking_action :9-17
// The super action comes from @odoo/addon-project-stock's buildPickingAction.

const warehouse = { outTypeId: 11n, inTypeId: 12n };
const superAction = buildPickingAction({
  actionName: 'From WH',
  projectId: 7n,
  partnerId: 9n,
  pickingType: { code: 'outgoing' },
  help: null,
});

describe('selectWarehousePickingTypeId (_get_picking_action, :12-16)', () => {
  test('outgoing picks out_type_id and incoming picks in_type_id', () => {
    expect(selectWarehousePickingTypeId('outgoing', warehouse)).toBe(11n);
    expect(selectWarehousePickingTypeId('incoming', warehouse)).toBe(12n);
  });

  test('other types, a missing picking type or a missing warehouse do not override', () => {
    expect(selectWarehousePickingTypeId('internal', warehouse)).toBeNull();
    expect(selectWarehousePickingTypeId(null, warehouse)).toBeNull();
    expect(selectWarehousePickingTypeId('outgoing', null)).toBeNull();
  });

  test('an empty picking type on the warehouse stays false', () => {
    expect(selectWarehousePickingTypeId('outgoing', { outTypeId: false, inTypeId: 12n })).toBe(
      false,
    );
    expect(selectWarehousePickingTypeId('incoming', { outTypeId: 11n, inTypeId: false })).toBe(
      false,
    );
  });
});

describe('applyWarehouseToPickingAction (_get_picking_action, :9-17)', () => {
  test('sets default_picking_type_id for outgoing without mutating super', () => {
    const result = applyWarehouseToPickingAction(superAction, 'outgoing', warehouse);
    expect(result.context.default_picking_type_id).toBe(11n);
    expect(result.context.restricted_picking_type_code).toBe('outgoing');
    expect(result.name).toBe('From WH');
    expect(superAction.context).not.toHaveProperty('default_picking_type_id');
  });

  test('sets default_picking_type_id for incoming', () => {
    const result = applyWarehouseToPickingAction(superAction, 'incoming', warehouse);
    expect(result.context.default_picking_type_id).toBe(12n);
  });

  test('leaves the action unchanged without picking type, warehouse or for internal', () => {
    expect(applyWarehouseToPickingAction(superAction, 'internal', warehouse)).toBe(superAction);
    expect(applyWarehouseToPickingAction(superAction, null, warehouse)).toBe(superAction);
    expect(applyWarehouseToPickingAction(superAction, 'outgoing', null)).toBe(superAction);
  });

  test('writes false when the warehouse has no matching picking type', () => {
    const result = applyWarehouseToPickingAction(superAction, 'outgoing', {
      outTypeId: false,
      inTypeId: 12n,
    });
    expect(result.context.default_picking_type_id).toBe(false);
  });
});
