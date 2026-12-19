import { describe, expect, test } from 'bun:test';

import {
  PORTAL_ENTRY_DEFAULTS,
  buildPortalQwebValues,
  filterVisiblePortalCards,
  getFrontendSessionInfo,
  getFrontendTranslationModules,
  planCheckAccessMakeKey,
} from '../index';

describe('ir.http portal extensions (models/ir_http.py)', () => {
  test('_get_translation_frontend_modules_name (:11-14) appends portal', () => {
    expect(getFrontendTranslationModules(['web', 'mail'])).toEqual(['web', 'mail', 'portal']);
    expect(getFrontendTranslationModules([])).toEqual(['portal']);
  });

  test('get_frontend_session_info (:16-22) exposes tour state for a session', () => {
    expect(getFrontendSessionInfo({ uid: null, tourEnabled: true, currentTour: 'x' })).toEqual({});
    expect(getFrontendSessionInfo({ uid: 7, tourEnabled: false, currentTour: 'x' })).toEqual({
      tour_enabled: false,
    });
    expect(getFrontendSessionInfo({ uid: 7, tourEnabled: true, currentTour: 'x' })).toEqual({
      tour_enabled: true,
      current_tour: 'x',
    });
  });
});

describe('ir.qweb portal environment (models/ir_qweb.py:11-25)', () => {
  const input = {
    minimalQcontext: false,
    context: { page_name: 'home', existing: 'context' },
    isHtmlEmpty: true,
    frontendLanguages: ['en_US', 'fr_FR'],
  };

  test('adds the portal values and setdefaults the context', () => {
    expect(buildPortalQwebValues({ existing: 'value' }, input)).toEqual({
      existing: 'value',
      is_html_empty: true,
      frontend_languages: ['en_US', 'fr_FR'],
      page_name: 'home',
    });
  });

  test('minimal_qcontext leaves the values untouched', () => {
    expect(buildPortalQwebValues({ a: 1 }, { ...input, minimalQcontext: true })).toEqual({ a: 1 });
  });
});

describe('res.users.apikeys.description portal access (models/res_users_apikeys_description.py:11-20)', () => {
  test('portal setting and portal user allows', () => {
    expect(planCheckAccessMakeKey({ allowApiKeys: true, isPortal: true })).toEqual({
      action: 'allow',
    });
  });

  test('portal setting and non-portal user raises the message', () => {
    expect(planCheckAccessMakeKey({ allowApiKeys: true, isPortal: false })).toEqual({
      action: 'raise',
      message: 'Only internal and portal users can create API keys',
    });
  });

  test('without the setting the original error is re-raised', () => {
    expect(planCheckAccessMakeKey({ allowApiKeys: false, isPortal: true })).toEqual({
      action: 'reraise',
    });
  });
});

describe('portal.entry (models/portal_entry.py)', () => {
  test('defaults (:4-18)', () => {
    expect(PORTAL_ENTRY_DEFAULTS).toEqual({
      sequence: '999',
      category: 'common_category',
      show_in_portal: true,
      is_config_card: false,
    });
  });

  test('_filter_visible_portal_cards (:20-21)', () => {
    const entries = [
      { id: 1, isConfigCard: true, placeholderCount: '' },
      { id: 2, isConfigCard: true, placeholderCount: '0' },
      { id: 3, isConfigCard: false, placeholderCount: '' },
      { id: 4, isConfigCard: true, placeholderCount: '2' },
      { id: 5, isConfigCard: true, placeholderCount: null },
    ];
    // '' and null are falsy; the Char '0' is truthy like any non-empty string.
    expect(filterVisiblePortalCards(entries).map((entry) => entry.id)).toEqual([1, 5]);
  });
});
