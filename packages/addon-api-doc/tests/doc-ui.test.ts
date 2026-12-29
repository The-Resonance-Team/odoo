import { describe, expect, test } from 'bun:test';

import {
  TABLE_TYPES,
  buildMethodRequest,
  closePanels,
  collectDocModules,
  compareTableRows,
  computeVirtualWindow,
  displayParameterDefault,
  docUILayout,
  getTypeColor,
  getTypeData,
  hasOverlayOpen,
  isMedium,
  isSmall,
  selectUrlTarget,
  shouldClosePanelsOnEscape,
  sortDocMethods,
  tableRowClass,
  tableRowValue,
  tableSortIcon,
} from '../index';
import type { TableCell } from '../index';

// Odoo 20 source:
//   static/src/components/doc_table.js TABLE_TYPES, getValue, computeItems,
//     getSortIcon, getClass
//   static/src/components/doc_model.js TYPE_COLORS, getTypeColor, getTypeData,
//     updateModules, updateMethods
//   static/src/components/doc_method.js request getter, getDefaultValue
//   static/src/components/doc_modal_search.js onScroll
//   static/src/doc_client.js selectUrlModel, hasOverlayOpen, closePanels,
//     Escape handler
//   static/src/utils/doc_ui_store.js isSmall, isMedium

describe('doc_table helpers', () => {
  test('TABLE_TYPES values', () => {
    expect(TABLE_TYPES).toEqual({ Id: 'id', Code: 'code-like', Tooltip: 'tooltip' });
  });

  test('tableRowValue reads object cells and stringifies the rest', () => {
    expect(tableRowValue('x')).toBe('x');
    expect(tableRowValue({ value: 3 })).toBe('3');
    expect(tableRowValue(null)).toBe('null');
    expect(tableRowValue(undefined)).toBe('undefined');
  });

  test('the ascending order is Odoo reversed compare', () => {
    const a: TableCell[] = ['a'];
    const b: TableCell[] = ['b'];
    expect(compareTableRows(a, b, 0, 'asc')).toBeGreaterThan(0);
    expect(compareTableRows(a, b, 0, 'desc')).toBeLessThan(0);
  });

  test('sort icons follow the active column and order', () => {
    expect(tableSortIcon(0, 'asc', 0)).toBe('arrow_upward');
    expect(tableSortIcon(0, 'desc', 0)).toBe('arrow_downward');
    expect(tableSortIcon(0, 'asc', 1)).toBe('swap_vert');
  });

  test('row classes keep the code vs code-like quirk', () => {
    expect(tableRowClass({ type: 'code' })).toBe('font-monospace');
    expect(tableRowClass({ type: 'code-like' })).toBe('');
    expect(tableRowClass({ type: 'code-like', class: 'text-success' })).toBe('text-success');
    expect(tableRowClass('plain')).toBe('');
  });
});

describe('doc_model helpers', () => {
  test('type colors cover the three buckets', () => {
    expect(getTypeColor('integer')).toBe('text-success');
    expect(getTypeColor('html')).toBe('text-info');
    expect(getTypeColor('many2one')).toBe('text-warning');
    expect(getTypeColor('json')).toBeUndefined();
  });

  test('a selection field carries its sub table', () => {
    expect(getTypeData({ type: 'selection', selection: [['a', 'A']] })).toMatchObject({
      type: TABLE_TYPES.Code,
      value: 'selection',
      class: 'text-success',
      subData: { headers: ['Value', 'Label'], items: [['a', 'A']] },
    });
  });

  test('a relational field carries its relation', () => {
    expect(getTypeData({ type: 'many2one', relation: 'res.partner' }).relation).toBe('res.partner');
  });

  test('modules are unique, core first, then locale order', () => {
    expect(
      collectDocModules(
        { a: { module: 'web' }, b: { module: 'base' }, c: {} },
        { d: { module: 'core' }, e: { module: 'web' } },
      ),
    ).toEqual(['core', 'base', 'web']);
    expect(collectDocModules({}, {})).toEqual([]);
  });

  test('CRUD methods come first in Odoo order, then alphabetical', () => {
    expect(sortDocMethods(['write', 'zzz', 'search', 'aaa', 'create'])).toEqual([
      'search',
      'create',
      'write',
      'aaa',
      'zzz',
    ]);
  });

  test('the example request keeps ids for record methods', () => {
    expect(buildMethodRequest({ parameters: { a: { annotation: 'int' } } })).toEqual({
      ids: [],
      context: {},
      a: '',
    });
  });

  test('any truthy api list (even empty) removes ids', () => {
    expect(buildMethodRequest({ api: ['model'] }).ids).toBeUndefined();
    expect(buildMethodRequest({ api: [] }).ids).toBeUndefined();
  });

  test('parameter defaults are quoted strings or raw values', () => {
    expect(displayParameterDefault({ default: 'x' })).toBe('"x"');
    expect(displayParameterDefault({ default: 3 })).toBe(3);
    expect(displayParameterDefault({})).toBe('-');
  });
});

describe('computeVirtualWindow', () => {
  test('the visible slice follows the scroll position', () => {
    expect(
      computeVirtualWindow({ scrollTop: 1100, viewportHeight: 500, rowHeight: 55, itemCount: 100 }),
    ).toEqual({ startIndex: 10, visibleCount: 30, scrollHeight: 5500, scrollOffsetY: 550 });
  });

  test('the start is clamped and the count is capped by the remaining items', () => {
    expect(
      computeVirtualWindow({ scrollTop: 0, viewportHeight: 500, rowHeight: 55, itemCount: 12 }),
    ).toMatchObject({ startIndex: 0, visibleCount: 12 });
    expect(
      computeVirtualWindow({ scrollTop: 4, viewportHeight: 100, rowHeight: 55, itemCount: 100 })
        .startIndex,
    ).toBe(0);
  });

  test('a custom node padding widens the window', () => {
    expect(
      computeVirtualWindow({
        scrollTop: 0,
        viewportHeight: 500,
        rowHeight: 55,
        itemCount: 100,
        nodePadding: 0,
      }).visibleCount,
    ).toBe(10);
  });
});

describe('doc_client decisions', () => {
  test('breakpoints are 960 and 1200', () => {
    expect(isSmall(959)).toBe(true);
    expect(isSmall(960)).toBe(false);
    expect(isMedium(1199)).toBe(true);
    expect(isMedium(1200)).toBe(false);
    expect(docUILayout(800)).toEqual({ isSmall: true, isMedium: true, size: 800 });
  });

  test('overlays depend on the screen and the panel', () => {
    const small = docUILayout(800);
    const medium = docUILayout(1100);
    const large = docUILayout(1400);
    expect(hasOverlayOpen(small, { showSidebar: true, showAside: false })).toBe(true);
    expect(hasOverlayOpen(medium, { showSidebar: true, showAside: true })).toBe(true);
    expect(hasOverlayOpen(large, { showSidebar: true, showAside: true })).toBe(false);
  });

  test('Escape closes panels only without a modal', () => {
    const small = docUILayout(800);
    const panels = { showSidebar: true, showAside: false };
    expect(shouldClosePanelsOnEscape(small, panels, false)).toBe(true);
    expect(shouldClosePanelsOnEscape(small, panels, true)).toBe(false);
  });

  test('closing panels respects the inline panels', () => {
    expect(closePanels(docUILayout(800), { showSidebar: true, showAside: false })).toEqual({
      showSidebar: false,
      showAside: false,
    });
    expect(closePanels(docUILayout(1100), { showSidebar: true, showAside: true })).toEqual({
      showSidebar: true,
      showAside: false,
    });
    expect(closePanels(docUILayout(1400), { showSidebar: true, showAside: true })).toEqual({
      showSidebar: true,
      showAside: true,
    });
  });

  test('the URL selects a model and its method or field', () => {
    const models = [{ model: 'res.partner', methods: ['name_get'], fields: { name: {} } }];
    expect(selectUrlTarget('/doc/res.partner', '#name_get', models)).toEqual({
      model: 'res.partner',
      method: 'name_get',
    });
    expect(selectUrlTarget('/doc/res.partner', '#name', models)).toEqual({
      model: 'res.partner',
      field: 'name',
    });
    expect(selectUrlTarget('/doc/res.partner', '#unknown', models)).toEqual({
      model: 'res.partner',
    });
    expect(selectUrlTarget('/doc/unknown', '#name_get', models)).toEqual({});
    expect(selectUrlTarget('/', '#name_get', models)).toEqual({});
  });
});
