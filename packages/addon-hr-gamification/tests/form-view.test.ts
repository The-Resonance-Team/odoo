import { describe, expect, test } from 'bun:test';
import {
  BADGES_TAB_NAME,
  BADGES_TAB_OPEN_DELAY_MS,
  BADGE_HIGHLIGHT_CLASSES,
  BADGE_HIGHLIGHT_LIFT_CLASS,
  BADGE_HIGHLIGHT_LIFT_DURATION_MS,
  findBadgeToHighlight,
  getBadgeDomSelector,
  getFormViewContextParams,
  shouldOpenBadgesTab,
} from '@odoo/addon-hr-gamification';

// Odoo 20 source: odoo-old/addons/hr_gamification/static/src/form_view.js
// (pinned 67611077d3ee).

describe('the record context (:11)', () => {
  test('params win over the context', () => {
    expect(
      getFormViewContextParams({ params: { open_badges_tab: true }, open_badges_tab: false }),
    ).toEqual({ open_badges_tab: true });
  });

  test('the context is used without params', () => {
    expect(getFormViewContextParams({ open_badges_tab: true })).toEqual({ open_badges_tab: true });
  });

  test('an empty params object is truthy in JavaScript', () => {
    expect(getFormViewContextParams({ params: {}, open_badges_tab: true })).toEqual({});
  });

  test('no context gives null', () => {
    expect(getFormViewContextParams(undefined)).toBeNull();
    expect(getFormViewContextParams(null)).toBeNull();
  });
});

describe('the badges tab guard (:12)', () => {
  test('opens only for the public employee with the flag', () => {
    expect(
      shouldOpenBadgesTab({ context: { open_badges_tab: true }, resModel: 'hr.employee.public' }),
    ).toBe(true);
  });

  test('another model or no flag does not open it', () => {
    expect(
      shouldOpenBadgesTab({ context: { open_badges_tab: true }, resModel: 'hr.employee' }),
    ).toBe(false);
    expect(shouldOpenBadgesTab({ context: {}, resModel: 'hr.employee.public' })).toBe(false);
    expect(shouldOpenBadgesTab({ context: null, resModel: 'hr.employee.public' })).toBe(false);
    expect(
      shouldOpenBadgesTab({ context: { open_badges_tab: false }, resModel: 'hr.employee.public' }),
    ).toBe(false);
  });
});

describe('the highlighted badge (:17-21)', () => {
  const badges = [
    { id: 1, resId: 101 },
    { id: 2, resId: 102 },
  ];

  test('the badge with the matching resId is highlighted', () => {
    expect(findBadgeToHighlight(badges, 102)).toEqual({ id: 2, resId: 102 });
  });

  test('no match gives null', () => {
    expect(findBadgeToHighlight(badges, 999)).toBeNull();
    expect(findBadgeToHighlight([], 101)).toBeNull();
    expect(findBadgeToHighlight(badges, null)).toBeNull();
  });

  test('the first match wins', () => {
    expect(
      findBadgeToHighlight(
        [
          { id: 1, resId: 5 },
          { id: 2, resId: 5 },
        ],
        5,
      ),
    ).toEqual({ id: 1, resId: 5 });
  });

  test('the DOM selector uses the badge id', () => {
    expect(getBadgeDomSelector(2)).toBe('[data-id="2"]');
  });

  test('the tab and highlight constants match the source', () => {
    expect(BADGES_TAB_NAME).toBe('received_badges');
    expect(BADGE_HIGHLIGHT_CLASSES).toEqual(['user-badge', 'user-badge-lift']);
    expect(BADGE_HIGHLIGHT_LIFT_CLASS).toBe('user-badge-lift');
    expect(BADGE_HIGHLIGHT_LIFT_DURATION_MS).toBe(2000);
    expect(BADGES_TAB_OPEN_DELAY_MS).toBe(100);
  });
});
