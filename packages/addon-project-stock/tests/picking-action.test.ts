import { describe, expect, test } from 'bun:test';

import {
  buildPickingAction,
  computePickingContext,
  computePickingDomain,
  computePickingViewMode,
} from '../index';

// Odoo 20 source: odoo-old/addons/project_stock/models/project_project.py.
//   action_open_deliveries   :10-12
//   action_open_receipts     :14-16
//   action_open_all_pickings :18-20
//   _get_picking_action      :22-45
// project_stock ships no tests at the pin. The restricted picking type context
// these actions set is exercised by stock/tests/test_move.py:6635 (incoming
// form) and :7029 (outgoing form), and by stock/tests/test_move2.py:2593
// (internal form).

const outgoing = { code: 'outgoing' };
const incoming = { code: 'incoming' };
const internal = { code: 'internal' };

describe('computePickingDomain (_get_picking_action domain, :23-26)', () => {
  test('the project restricts the pickings', () => {
    expect(computePickingDomain(7n, null)).toEqual([
      { field: 'project_id', operator: '=', value: 7n },
    ]);
  });

  test('a picking type adds its code', () => {
    // :25-26: domain &= Domain('picking_type_id.code', '=', picking_type)
    expect(computePickingDomain(7n, outgoing)).toEqual([
      { field: 'project_id', operator: '=', value: 7n },
      { field: 'picking_type_id.code', operator: '=', value: 'outgoing' },
    ]);
  });

  test('each call returns a fresh array', () => {
    expect(computePickingDomain(7n, null)).not.toBe(computePickingDomain(7n, null));
  });
});

describe('computePickingContext (_get_picking_action context, :24-29)', () => {
  test('the project is always the default', () => {
    expect(computePickingContext({ projectId: 7n, partnerId: null, pickingType: null })).toEqual({
      default_project_id: 7n,
    });
  });

  test('a picking type is restricted and the delivery partner is set', () => {
    expect(computePickingContext({ projectId: 7n, partnerId: 9n, pickingType: outgoing })).toEqual({
      default_project_id: 7n,
      restricted_picking_type_code: 'outgoing',
      default_partner_id: 9n,
    });
  });

  test('an empty project partner stays False, like an empty many2one id', () => {
    // :29: context['default_partner_id'] = self.partner_id.id
    expect(
      computePickingContext({ projectId: 7n, partnerId: null, pickingType: outgoing })
        .default_partner_id,
    ).toBe(false);
  });

  test('only deliveries get the partner default', () => {
    expect(
      computePickingContext({ projectId: 7n, partnerId: 9n, pickingType: incoming }),
    ).not.toHaveProperty('default_partner_id');
  });
});

describe('computePickingViewMode (_get_picking_action view mode, :30-32)', () => {
  test('deliveries hide activities', () => {
    expect(computePickingViewMode(outgoing)).toBe('list,kanban,form,calendar');
  });

  test('receipts, all pickings and any other type show activities', () => {
    // :31-32: if picking_type != 'outgoing': view_mode += ',activity'
    expect(computePickingViewMode(incoming)).toBe('list,kanban,form,calendar,activity');
    expect(computePickingViewMode(internal)).toBe('list,kanban,form,calendar,activity');
    expect(computePickingViewMode(null)).toBe('list,kanban,form,calendar,activity');
  });
});

describe('buildPickingAction (_get_picking_action, :22-45)', () => {
  test('action_open_deliveries is the outgoing action (:10-12)', () => {
    expect(
      buildPickingAction({
        actionName: 'From WH',
        projectId: 7n,
        partnerId: 9n,
        pickingType: outgoing,
        help: null,
      }),
    ).toEqual({
      name: 'From WH',
      type: 'ir.actions.act_window',
      res_model: 'stock.picking',
      view_mode: 'list,kanban,form,calendar',
      domain: [
        { field: 'project_id', operator: '=', value: 7n },
        { field: 'picking_type_id.code', operator: '=', value: 'outgoing' },
      ],
      context: {
        default_project_id: 7n,
        restricted_picking_type_code: 'outgoing',
        default_partner_id: 9n,
      },
      help: null,
    });
  });

  test('action_open_receipts is the incoming action (:14-16)', () => {
    const action = buildPickingAction({
      actionName: 'To WH',
      projectId: 7n,
      partnerId: 9n,
      pickingType: incoming,
      help: null,
    });
    expect(action.name).toBe('To WH');
    expect(action.view_mode).toBe('list,kanban,form,calendar,activity');
    expect(action.domain).toEqual([
      { field: 'project_id', operator: '=', value: 7n },
      { field: 'picking_type_id.code', operator: '=', value: 'incoming' },
    ]);
    expect(action.context).toEqual({
      default_project_id: 7n,
      restricted_picking_type_code: 'incoming',
    });
  });

  test('action_open_all_pickings has no picking type restriction (:18-20)', () => {
    const action = buildPickingAction({
      actionName: 'Stock Moves',
      projectId: 7n,
      partnerId: 9n,
      pickingType: null,
      help: null,
    });
    expect(action.domain).toEqual([{ field: 'project_id', operator: '=', value: 7n }]);
    expect(action.context).toEqual({ default_project_id: 7n });
    expect(action.view_mode).toBe('list,kanban,form,calendar,activity');
  });

  for (const [label, pickingType] of [
    ['deliveries', outgoing],
    ['receipts', incoming],
    ['all pickings', null],
  ] as const) {
    test(`${label} open the stock.picking window action`, () => {
      const action = buildPickingAction({
        actionName: 'action',
        projectId: 7n,
        partnerId: null,
        pickingType,
        help: null,
      });
      expect(action.type).toBe('ir.actions.act_window');
      expect(action.res_model).toBe('stock.picking');
    });
  }

  test('the rendered help is passed through, not rendered here (:40-44)', () => {
    expect(
      buildPickingAction({
        actionName: 'From WH',
        projectId: 7n,
        partnerId: null,
        pickingType: outgoing,
        help: '<p>Deliveries</p>',
      }).help,
    ).toBe('<p>Deliveries</p>');
  });
});
