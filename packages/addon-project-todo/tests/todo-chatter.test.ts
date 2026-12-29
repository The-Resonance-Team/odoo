import { describe, expect, test } from 'bun:test';

import {
  applyChatterPanelToggle,
  canExpandHtmlField,
  computeChatterToggle,
  computeSizeToExpandHtmlField,
  isFromActivityView,
  parseChatterOpenedStorage,
  shouldToggleChatterOnEffect,
  shouldToggleChatterOnMount,
  TODO_CHATTER_PANEL,
  TODO_HTML_EXPAND_SIZES,
} from '../index';

// Odoo 20 source: odoo-old/addons/project_todo/static/src/
// views/todo_form/todo_form_control_panel.js (:9-39),
// views/todo_form/todo_form_renderer.js (:5-18),
// components/todo_chatter_panel/todo_chatter_panel.js (:14-31) and
// static/tests/todo_form_view.test.js.

describe('isFromActivityView (control panel :18-20)', () => {
  test('looks at the last action stack entry', () => {
    expect(isFromActivityView([{ view_type: 'list' }, { view_type: 'activity' }])).toBe(true);
    expect(isFromActivityView([{ view_type: 'activity' }, { view_type: 'form' }])).toBe(false);
    expect(isFromActivityView([{ view_type: 'form' }])).toBe(false);
  });

  test('an empty or missing stack is not an activity view', () => {
    expect(isFromActivityView([])).toBe(false);
    expect(isFromActivityView(undefined)).toBe(false);
    expect(isFromActivityView(null)).toBe(false);
  });
});

describe('shouldToggleChatterOnEffect (control panel :11-15)', () => {
  test('opens the chatter on a small screen when it is hidden', () => {
    expect(shouldToggleChatterOnEffect({ isSmall: true, displayChatter: false })).toBe(true);
    expect(shouldToggleChatterOnEffect({ isSmall: true, displayChatter: true })).toBe(false);
    expect(shouldToggleChatterOnEffect({ isSmall: false, displayChatter: false })).toBe(false);
  });
});

describe('parseChatterOpenedStorage (control panel :24)', () => {
  test('parses the stored JSON, null included', () => {
    expect(parseChatterOpenedStorage('true')).toBe(true);
    expect(parseChatterOpenedStorage('false')).toBe(false);
    expect(parseChatterOpenedStorage(null)).toBeNull();
  });

  test('an invalid stored value throws like JSON.parse', () => {
    expect(() => parseChatterOpenedStorage('not json')).toThrow();
  });
});

describe('shouldToggleChatterOnMount (control panel :21-27)', () => {
  const base = { isSmall: false, displayChatter: false, storedChatterOpened: null };

  test('opens when coming from the activity view', () => {
    expect(shouldToggleChatterOnMount({ ...base, actionStack: [{ view_type: 'activity' }] })).toBe(
      true,
    );
  });

  test('opens when the stored value is true', () => {
    // todo_form_view.test.js asserts the localStorage round trip.
    expect(shouldToggleChatterOnMount({ ...base, storedChatterOpened: 'true' })).toBe(true);
    expect(shouldToggleChatterOnMount({ ...base, storedChatterOpened: 'false' })).toBe(false);
    expect(shouldToggleChatterOnMount({ ...base, storedChatterOpened: null })).toBe(false);
  });

  test('a small screen or an already displayed chatter does not toggle', () => {
    expect(
      shouldToggleChatterOnMount({ ...base, isSmall: true, storedChatterOpened: 'true' }),
    ).toBe(false);
    expect(
      shouldToggleChatterOnMount({ ...base, displayChatter: true, storedChatterOpened: 'true' }),
    ).toBe(false);
  });
});

describe('computeChatterToggle (control panel :31-38)', () => {
  test('flips the flag and persists only on a user event', () => {
    expect(computeChatterToggle(false, true)).toEqual({
      displayChatter: true,
      persistedValue: true,
    });
    expect(computeChatterToggle(true, true)).toEqual({
      displayChatter: false,
      persistedValue: false,
    });
    expect(computeChatterToggle(false, false)).toEqual({
      displayChatter: true,
      persistedValue: null,
    });
  });
});

describe('HTML field expansion (renderer :9-18)', () => {
  test('the threshold is XXL with the chatter and SM without it', () => {
    expect(TODO_HTML_EXPAND_SIZES).toEqual({ SM: 1, XXL: 5 });
    expect(computeSizeToExpandHtmlField(true)).toBe(5);
    expect(computeSizeToExpandHtmlField(false)).toBe(1);
  });

  test('a field expands when its size reaches the threshold', () => {
    expect(canExpandHtmlField(5, 5)).toBe(true);
    expect(canExpandHtmlField(4, 5)).toBe(false);
    expect(canExpandHtmlField(1, 1)).toBe(true);
    expect(canExpandHtmlField(0, 1)).toBe(false);
  });
});

describe('chatter panel (todo_chatter_panel.js:14-31)', () => {
  test('the panel registration carries its classes', () => {
    expect(TODO_CHATTER_PANEL.name).toBe('todo_chatter_panel');
    expect(TODO_CHATTER_PANEL.additionalClasses).toContain('o_todo_chatter');
    expect(TODO_CHATTER_PANEL.additionalClasses).toContain('d-none');
  });

  test('the toggle mirrors the display state and hides when closed', () => {
    expect(applyChatterPanelToggle(true)).toEqual({ displayChatter: true, hidden: false });
    expect(applyChatterPanelToggle(false)).toEqual({ displayChatter: false, hidden: true });
  });
});
