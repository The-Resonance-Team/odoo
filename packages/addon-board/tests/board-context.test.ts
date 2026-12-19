import { describe, expect, test } from 'bun:test';

import { ADD_TO_BOARD_MENU, buildBoardContextToSave, isAddToBoardDisplayed } from '../index';

// Odoo 20 source:
//   odoo-old/addons/board/static/src/add_to_board/add_to_board.js:46-118

describe('buildBoardContextToSave', () => {
  test('drops search_default_ entries from the global context', () => {
    const context = buildBoardContextToSave({
      globalContext: { search_default_filter: 1, search_default_foo: 'x', fire: 'on the bayou' },
      context: {},
      groupBys: [],
      orderBy: [],
    });
    expect(context).toEqual({
      fire: 'on the bayou',
      orderedBy: [],
      group_by: [],
      dashboard_merge_domains_contexts: false,
    });
  });

  test('the search context wins over the global context', () => {
    const context = buildBoardContextToSave({
      globalContext: { fire: 'global' },
      context: { fire: 'on the bayou' },
      groupBys: [],
      orderBy: [],
    });
    expect(context.fire).toBe('on the bayou');
  });

  test('saves the group, order and merge selections', () => {
    const orderBy = [{ name: 'foo', asc: true }];
    const context = buildBoardContextToSave({
      globalContext: {},
      context: {},
      groupBys: ['foo'],
      orderBy,
    });
    expect(context.group_by).toEqual(['foo']);
    expect(context.orderedBy).toEqual(orderBy);
    expect(context.dashboard_merge_domains_contexts).toBe(false);
  });
});

describe('isAddToBoardDisplayed', () => {
  test('a window action with an id is displayed', () => {
    expect(
      isAddToBoardDisplayed({
        actionType: 'ir.actions.act_window',
        actionId: 1,
        viewType: 'list',
      }),
    ).toBe(true);
  });

  test('a form view, another action type or no action id hides it', () => {
    expect(
      isAddToBoardDisplayed({ actionType: 'ir.actions.act_window', actionId: 1, viewType: 'form' }),
    ).toBe(false);
    expect(
      isAddToBoardDisplayed({ actionType: 'ir.actions.server', actionId: 1, viewType: 'list' }),
    ).toBe(false);
    expect(
      isAddToBoardDisplayed({
        actionType: 'ir.actions.act_window',
        actionId: false,
        viewType: 'list',
      }),
    ).toBe(false);
    expect(isAddToBoardDisplayed({ actionType: 'ir.actions.act_window', viewType: 'list' })).toBe(
      false,
    );
  });

  test('the menu keeps Odoo group and sequence', () => {
    expect(ADD_TO_BOARD_MENU).toEqual({ groupNumber: 10, sequence: 10 });
  });
});
