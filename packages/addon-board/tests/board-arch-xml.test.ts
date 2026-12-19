import { describe, expect, test } from 'bun:test';

import {
  addActionToBoardArch,
  canAddActionToDashboard,
  parseBoardArch,
  preprocessBoardArch,
  serializeBoardArch,
} from '../index';

// Odoo 20 sources:
//   odoo-old/addons/board/models/board.py:17-44 (_arch_preprocessing)
//   odoo-old/addons/board/static/src/board_controller.js:128-145 (saveBoard)
//   odoo-old/addons/board/controllers/main.py:10-37 (add_to_dashboard)

const myDashboard = `<form string="My Dashboard">
  <board style="2-1">
    <column>
      <action name="51" string="ABC" view_mode="list" context="{}" domain="[]" fold="0"/>
    </column>
  </board>
</form>`;

describe('serializeBoardArch', () => {
  test('round-trips the parsed arch', () => {
    const board = parseBoardArch(myDashboard);
    const reparsed = parseBoardArch(serializeBoardArch(board));
    expect(reparsed).toEqual(board);
  });

  test('keeps the layout on the board element and the fold flag', () => {
    const board = parseBoardArch(myDashboard);
    const arch = serializeBoardArch(board);
    expect(arch).toContain('<board style="2-1">');
    expect(arch).toContain('fold="0"');
    expect(parseBoardArch(serializeBoardArch({ ...board, title: null })).title).toBeNull();
  });

  test('serializes a folded action with fold="1"', () => {
    const board = parseBoardArch(
      `<form><board><column><action name="1" fold="1"/></column></board></form>`,
    );
    expect(serializeBoardArch(board)).toContain('fold="1"');
  });
});

describe('preprocessBoardArch', () => {
  test('forces the board js class', () => {
    const arch = preprocessBoardArch('<form string="My Dashboard"><board><column/></board></form>');
    expect(arch).toContain('js_class="board"');
  });

  test('removes invisible actions recursively but keeps empty invisibles', () => {
    const arch = preprocessBoardArch(`
      <form>
        <board>
          <column>
            <action name="1" invisible="1"/>
            <action name="2" invisible=""/>
            <action name="3"/>
            <t>
              <action name="4" invisible="True"/>
              <action name="5"/>
            </t>
          </column>
        </board>
      </form>`);
    const board = parseBoardArch(arch);
    expect(board.columns[0]?.actions.map((action) => action.actionId)).toEqual([2, 3, 5]);
  });
});

describe('canAddActionToDashboard', () => {
  test('requires the dashboard form action and an action id', () => {
    const action = { resModel: 'board.board', firstViewType: 'form' };
    expect(canAddActionToDashboard(action, 1)).toBe(true);
    expect(canAddActionToDashboard(action, false)).toBe(false);
    expect(canAddActionToDashboard({ ...action, firstViewType: 'list' }, 1)).toBe(false);
    expect(canAddActionToDashboard({ ...action, resModel: 'res.partner' }, 1)).toBe(false);
    expect(canAddActionToDashboard(null, 1)).toBe(false);
  });
});

describe('addActionToBoardArch', () => {
  const action = {
    actionId: 149,
    name: 'Partner',
    viewMode: 'list',
    context: {
      allowed_company_ids: [1, 2],
      fire: 'on the bayou',
      group_by: ['foo'],
      orderedBy: [{ name: 'foo', asc: true }],
      dashboard_merge_domains_contexts: false,
    },
    domain: [['foo', '!=', false]],
  };

  test('inserts the action first in the first column', () => {
    const updated = addActionToBoardArch(myDashboard, action);
    expect(updated).not.toBeNull();
    const board = parseBoardArch(updated ?? '');
    expect(board.columns[0]?.actions.map((entry) => entry.actionId)).toEqual([149, 51]);
    const added = board.columns[0]?.actions[0];
    expect(added?.title).toBe('Partner');
    expect(added?.viewMode).toBe('list');
    expect(added?.domain).toEqual([['foo', '!=', false]]);
    // The controller writes str(domain), the Python repr of the JS list.
    expect(added?.domainString).toBe("[['foo', '!=', False]]");
  });

  test('removes allowed_company_ids and keeps the Python repr of the context', () => {
    const updated = addActionToBoardArch(myDashboard, action) ?? '';
    const added = parseBoardArch(updated).columns[0]?.actions[0];
    expect(added?.context).toBe(
      "{'fire': 'on the bayou', 'group_by': ['foo'], 'orderedBy': [{'name': 'foo', 'asc': True}], 'dashboard_merge_domains_contexts': False}",
    );
  });

  test('uses the Odoo default empty title', () => {
    const updated = addActionToBoardArch(myDashboard, { ...action, name: undefined }) ?? '';
    expect(parseBoardArch(updated).columns[0]?.actions[0]?.title).toBe('');
  });

  test('returns null without a board column', () => {
    expect(addActionToBoardArch('<form><board/></form>', action)).toBeNull();
    expect(addActionToBoardArch('<form><column/></form>', action)).toBeNull();
  });

  test('rejects malformed XML', () => {
    expect(() => addActionToBoardArch('<form>', action)).toThrow();
  });
});
