import { describe, expect, test } from 'bun:test';

import { computeFrontendTranslationModules } from '../index';

// Odoo 20 source: odoo-old/addons/portal_rating/models/ir_http.py:9-15.
// portal_rating ships no Python tests for this hook; expected values are
// transcribed from the source (mods + ['portal_rating']).

describe('computeFrontendTranslationModules (ir_http.py:9-15)', () => {
  test('appends portal_rating to the frontend modules', () => {
    expect(computeFrontendTranslationModules(['portal'])).toEqual(['portal', 'portal_rating']);
  });

  test('an empty chain yields portal_rating alone', () => {
    expect(computeFrontendTranslationModules([])).toEqual(['portal_rating']);
  });

  test('does not deduplicate an already listed portal_rating', () => {
    expect(computeFrontendTranslationModules(['portal', 'portal_rating'])).toEqual([
      'portal',
      'portal_rating',
      'portal_rating',
    ]);
  });

  test('keeps the given order and does not mutate the input', () => {
    const modules = ['first', 'second'];
    expect(computeFrontendTranslationModules(modules)).toEqual([
      'first',
      'second',
      'portal_rating',
    ]);
    expect(modules).toEqual(['first', 'second']);
  });
});
