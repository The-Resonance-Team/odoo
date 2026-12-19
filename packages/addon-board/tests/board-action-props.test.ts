import { describe, expect, test } from 'bun:test';

import { buildBoardActionView, buildBoardRecordAction } from '../index';

// Odoo 20 source:
//   odoo-old/addons/board/static/src/board_action.js:14-79

const listAction = { res_model: 'partner', views: [[4, 'list']] as const };

describe('buildBoardActionView', () => {
  test('a missing action is invalid', () => {
    expect(buildBoardActionView({ actionId: 51 }, null, 'en_US')).toBeNull();
    expect(buildBoardActionView({ actionId: 51 }, undefined, 'en_US')).toBeNull();
  });

  test('the view mode defaults to the first view of the action', () => {
    // Mirrors the Odoo test "can render an action without view_mode
    // attribute".
    const result = buildBoardActionView({ actionId: 51 }, listAction, 'en_US');
    expect(result?.props.type).toBe('list');
    expect(result?.props.viewId).toBe(4);
    expect(result?.props.views).toEqual([
      [4, 'list'],
      [false, 'search'],
    ]);
  });

  test('an explicit view mode selects the matching view', () => {
    const loaded = {
      res_model: 'partner',
      views: [
        [4, 'list'],
        [5, 'kanban'],
        [9, 'search'],
      ] as const,
    };
    const result = buildBoardActionView({ actionId: 51, viewMode: 'kanban' }, loaded, 'en_US');
    expect(result?.props.type).toBe('kanban');
    expect(result?.props.viewId).toBe(5);
    expect(result?.props.views).toEqual([
      [5, 'kanban'],
      [9, 'search'],
    ]);
  });

  test('an empty view mode falls back to the first view', () => {
    const result = buildBoardActionView({ actionId: 51, viewMode: '' }, listAction, 'en_US');
    expect(result?.props.type).toBe('list');
  });

  test('reports the form view of the action', () => {
    const loaded = {
      res_model: 'partner',
      views: [
        [4, 'list'],
        [5, 'form'],
      ] as const,
    };
    expect(buildBoardActionView({ actionId: 51 }, loaded, 'en_US')?.formViewId).toBe(5);
    expect(buildBoardActionView({ actionId: 51 }, listAction, 'en_US')?.formViewId).toBe(false);
  });

  test('a list view has no selectors, another view keeps them', () => {
    expect(buildBoardActionView({ actionId: 51 }, listAction, 'en_US')?.props.allowSelectors).toBe(
      false,
    );
    const kanban = {
      res_model: 'partner',
      views: [[5, 'kanban']] as const,
    };
    expect(
      buildBoardActionView({ actionId: 51 }, kanban, 'en_US')?.props.allowSelectors,
    ).toBeUndefined();
  });

  test('merges the action context with the user language, which wins', () => {
    const result = buildBoardActionView(
      { actionId: 51, context: { lang: 'en_US', fire: 'x' } },
      listAction,
      'fr_FR',
    );
    expect(result?.props.context).toEqual({ lang: 'fr_FR', fire: 'x' });
  });

  test('wraps a string group_by in a list and keeps a list', () => {
    const asString = buildBoardActionView(
      { actionId: 51, context: { group_by: 'bar' } },
      listAction,
      'en_US',
    );
    expect(asString?.props.groupBy).toEqual(['bar']);
    const asList = buildBoardActionView(
      { actionId: 51, context: { group_by: ['bar', 'foo'] } },
      listAction,
      'en_US',
    );
    expect(asList?.props.groupBy).toEqual(['bar', 'foo']);
  });

  test('no context means no context and no groupBy', () => {
    const result = buildBoardActionView({ actionId: 51 }, listAction, 'en_US');
    expect(result?.props.context).toBeUndefined();
    expect('groupBy' in (result?.props ?? {})).toBe(false);
  });

  test('passes the action domain through', () => {
    const domain = [['foo', '!=', false]];
    const result = buildBoardActionView({ actionId: 51, domain }, listAction, 'en_US');
    expect(result?.props.domain).toEqual(domain);
  });
});

describe('buildBoardRecordAction', () => {
  test('opens a record in its form view', () => {
    expect(buildBoardRecordAction('partner', 1, 5)).toEqual({
      type: 'ir.actions.act_window',
      res_model: 'partner',
      views: [[5, 'form']],
      res_id: 1,
    });
  });

  test('keeps a missing form view id', () => {
    expect(buildBoardRecordAction('partner', 1, false).views).toEqual([[false, 'form']]);
  });
});
