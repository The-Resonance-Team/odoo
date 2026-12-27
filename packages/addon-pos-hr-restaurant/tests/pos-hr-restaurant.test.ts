import { describe, expect, test } from 'bun:test';

import {
  POS_HR_RESTAURANT_AUTO_INSTALL,
  POS_HR_RESTAURANT_DEPENDS,
  POS_HR_RESTAURANT_NAME,
  resolvePostLoginDefaultScreen,
} from '../index';

// Odoo 20 source: odoo-old/addons/pos_hr_restaurant (pinned ref 67611077d3ee).
// The addon has no Python models and no Python test logic beyond two frontend
// tours that exercise the combined pos_hr + pos_restaurant flow. The manifest
// contract and the post-login landing-screen decision are transcribed from
// __manifest__.py and static/tests/tours/pos_hr_restaurant_tour.js.

describe('pos_hr_restaurant manifest contract', () => {
  test('declares the link-module identity', () => {
    expect(POS_HR_RESTAURANT_NAME).toBe('POS HR Restaurant');
  });

  test('depends on pos_hr and pos_restaurant', () => {
    expect(POS_HR_RESTAURANT_DEPENDS).toEqual(['pos_hr', 'pos_restaurant']);
  });

  test('is auto-installed when both dependencies are present', () => {
    expect(POS_HR_RESTAURANT_AUTO_INSTALL).toBe(true);
  });
});

describe('resolvePostLoginDefaultScreen', () => {
  // test_post_login_default_screen_is_tables: default_screen 'tables' lands on
  // the floor (tables) screen after HR employee login.
  test('routes to tables when default_screen is tables', () => {
    expect(resolvePostLoginDefaultScreen('tables')).toBe('tables');
  });

  // test_post_login_default_screen_is_register: default_screen 'register' lands
  // on the product (register) screen after HR employee login.
  test('routes to register when default_screen is register', () => {
    expect(resolvePostLoginDefaultScreen('register')).toBe('register');
  });

  // pos_restaurant defines the field default as 'tables'; unknown/missing values
  // fall back to tables rather than erroring.
  test('falls back to tables for an unknown value', () => {
    expect(resolvePostLoginDefaultScreen('unknown')).toBe('tables');
  });

  test('falls back to tables for null', () => {
    expect(resolvePostLoginDefaultScreen(null)).toBe('tables');
  });

  test('falls back to tables for undefined', () => {
    expect(resolvePostLoginDefaultScreen(undefined)).toBe('tables');
  });
});
