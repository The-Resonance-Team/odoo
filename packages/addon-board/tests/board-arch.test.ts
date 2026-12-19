import { describe, expect, test } from 'bun:test';

import { BOARD_COLUMN_COUNT, BoardError, DEFAULT_BOARD_LAYOUT, parseBoardArch } from '../index';

// Odoo 20 source: odoo-old/addons/board/static/src/board_view.js
//   BoardArchParser.parse :8-59

const dashboard = (body: string, formAttributes = 'string="My Dashboard" js_class="board"') =>
  `<form ${formAttributes}>${body}</form>`;

describe('parseBoardArch', () => {
  test('reads the form title and the default layout', () => {
    const board = parseBoardArch(dashboard('<board><column></column></board>'));
    expect(board.title).toBe('My Dashboard');
    expect(board.layout).toBe(DEFAULT_BOARD_LAYOUT);
    expect(board.layout).toBe('2-1');
    expect(board.colNumber).toBe(2);
    expect(board.isEmpty).toBe(true);
    expect(board.customViewId).toBe(false);
  });

  test('reads the layout style and counts its columns', () => {
    const board = parseBoardArch(dashboard('<board style="1-1-1"><column></column></board>'));
    expect(board.layout).toBe('1-1-1');
    expect(board.colNumber).toBe(3);
  });

  test('always seeds three columns, whatever the layout', () => {
    // board_view.js:19 initializes columns: [{}, {}, {}], and the template
    // only renders the first colNumber ones.
    const board = parseBoardArch(dashboard('<board style="1"><column></column></board>'));
    expect(board.columns).toHaveLength(BOARD_COLUMN_COUNT);
    expect(BOARD_COLUMN_COUNT).toBe(3);
  });

  test('groups actions by column in document order with sequential ids', () => {
    const board = parseBoardArch(
      dashboard(`
        <board style="2-1">
          <column>
            <action name="51" string="ABC"></action>
            <action name="52" string="DEF"></action>
          </column>
          <column>
            <action name="53" string="GHI"></action>
          </column>
        </board>`),
    );
    expect(board.isEmpty).toBe(false);
    expect(
      board.columns[0]?.actions.map((action) => [action.id, action.actionId, action.title]),
    ).toEqual([
      [1, 51, 'ABC'],
      [2, 52, 'DEF'],
    ]);
    expect(
      board.columns[1]?.actions.map((action) => [action.id, action.actionId, action.title]),
    ).toEqual([[3, 53, 'GHI']]);
    expect(board.columns[2]?.actions).toEqual([]);
  });

  test('reads view_mode, context and a numeric name', () => {
    const board = parseBoardArch(
      dashboard(
        `<board><column><action name="51" view_mode="list" context="{'group_by': ['bar']}"></action></column></board>`,
      ),
    );
    const action = board.columns[0]?.actions[0];
    expect(action?.actionId).toBe(51);
    expect(action?.viewMode).toBe('list');
    expect(action?.context).toBe("{'group_by': ['bar']}");
    expect(action?.title).toBeNull();
  });

  test('fold is the boolean of parseInt(fold, 10)', () => {
    const folded = (fold: string | null) => {
      const attribute = fold === null ? '' : ` fold="${fold}"`;
      const board = parseBoardArch(
        dashboard(`<board><column><action name="1"${attribute}></action></column></board>`),
      );
      return board.columns[0]?.actions[0]?.isFolded;
    };
    expect(folded(null)).toBe(false);
    expect(folded('1')).toBe(true);
    expect(folded('2')).toBe(true);
    expect(folded('0')).toBe(false);
    expect(folded('')).toBe(false);
    expect(folded('abc')).toBe(false);
  });

  test('parses the domain and keeps the original attribute text', () => {
    const board = parseBoardArch(
      dashboard(
        `<board><column><action name="51" domain="[['foo', '!=', False]]"></action></column></board>`,
      ),
    );
    const action = board.columns[0]?.actions[0];
    expect(action?.domain).toEqual([['foo', '!=', false]]);
    expect(action?.domainString).toBe("[['foo', '!=', False]]");
  });

  test('prefixes the implicit AND operator like Domain.toList', () => {
    const board = parseBoardArch(
      dashboard(
        `<board><column><action name="51" domain="[['a', '=', 1], ['b', '=', 2]]"></action></column></board>`,
      ),
    );
    expect(board.columns[0]?.actions[0]?.domain).toEqual(['&', ['a', '=', 1], ['b', '=', 2]]);
  });

  test('leaves the domain undefined when the attribute is absent', () => {
    const board = parseBoardArch(
      dashboard('<board><column><action name="51"></action></column></board>'),
    );
    const action = board.columns[0]?.actions[0];
    expect(action?.domain).toBeUndefined();
    expect(action?.domainString).toBeUndefined();
  });

  test('name parses to NaN when absent or not numeric', () => {
    const board = parseBoardArch(
      dashboard(
        '<board><column><action string="ABC"></action><action name="abc"></action></column></board>',
      ),
    );
    expect(Number.isNaN(board.columns[0]?.actions[0]?.actionId)).toBe(true);
    expect(Number.isNaN(board.columns[0]?.actions[1]?.actionId)).toBe(true);
  });

  test('keeps the custom view id it is given', () => {
    const board = parseBoardArch(dashboard('<board><column></column></board>'), 7);
    expect(board.customViewId).toBe(7);
  });

  test('an action outside a column is an invalid arch', () => {
    expect(() => parseBoardArch(dashboard('<board><action name="1"></action></board>'))).toThrow(
      BoardError,
    );
  });

  test('an invalid domain is rejected', () => {
    expect(() =>
      parseBoardArch(
        dashboard(`<board><column><action name="1" domain="[('a',)]"></action></column></board>`),
      ),
    ).toThrow(BoardError);
    expect(() =>
      parseBoardArch(
        dashboard(`<board><column><action name="1" domain="[uid]"></action></column></board>`),
      ),
    ).toThrow("Name 'uid' is not defined");
  });

  test('malformed XML is rejected', () => {
    expect(() => parseBoardArch('<form><board></form>')).toThrow();
  });
});
