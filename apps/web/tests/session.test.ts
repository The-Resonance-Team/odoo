import { describe, expect, test } from 'bun:test';

import { REGISTRY_HASH } from '../src/generated/registry-hash';
import { toOdooSession } from '../src/core/session';

describe('toOdooSession', () => {
  test('an anonymous API session maps to an empty Odoo session', () => {
    const session = toOdooSession({
      authenticated: false,
      expires_at: null,
      uid: null,
      is_public: true,
    });
    expect(session.uid).toBeNull();
    expect(session.user_id).toBe(false);
    expect(session.name).toBe('');
    expect(session.authenticated).toBe(false);
    expect(session.is_public).toBe(true);
    expect(session.is_internal_user).toBe(false);
    expect(session.groups).toEqual({});
    expect(session.user_context).toEqual({});
    expect(session.user_settings).toEqual({});
    expect(session.currencies).toEqual({});
    expect(session.web_tours).toEqual([]);
    expect(session.registry_hash).toBe(REGISTRY_HASH);
    // Odoo's client requires a current company, even when the API has none.
    expect(session.user_companies.current_company).toBe(1);
    expect(session.user_companies.allowed_companies[1]).toEqual({ id: 1, name: 'Odoo' });
  });

  test('the full API session_info maps every field the web client reads', () => {
    const session = toOdooSession({
      authenticated: true,
      expires_at: '2027-01-01T00:00:00.000Z',
      uid: 7,
      name: 'Ada',
      username: 'ada',
      partner_id: 3,
      partner_display_name: 'Ada Lovelace',
      partner_write_date: '2026-12-18 10:00:00',
      is_admin: true,
      is_system: true,
      is_public: false,
      is_internal_user: true,
      is_regular_user: true,
      groups: { 'base.group_allow_export': true },
      user_context: { lang: 'en_US', tz: 'Asia/Ho_Chi_Minh', uid: 7 },
      user_settings: { id: 4, user_id: { id: 7 } },
      user_companies: {
        current_company: 5,
        allowed_companies: { '5': { id: 5, name: 'My Company', currency_id: 1 } },
        disallowed_ancestor_companies: {},
      },
      home_action_id: 9,
      show_effect: true,
      db: 'odoo',
      registry_hash: 'server-hash',
      server_version: '20.0',
      server_version_info: [20, 0, 0, 'final', 0, ''],
      currencies: { '1': { name: 'USD', symbol: '$', position: 'before', digits: [69, 2] } },
      active_ids_limit: 20000,
      max_file_upload_size: 134217728,
      quick_login: true,
      support_url: 'https://www.odoo.com/buy',
      web_tours: [],
      tour_enabled: false,
      bundle_params: { lang: 'en_US' },
      view_info: { list: { display_name: 'List', icon: 'reorder', multi_record: true } },
      translation_hash: '',
      test_mode: false,
      device_salt: false,
    });
    expect(session.uid).toBe(7);
    expect(session.user_id).toEqual([7, 'Ada']);
    expect(session.username).toBe('ada');
    expect(session.partner_id).toBe(3);
    expect(session.partner_display_name).toBe('Ada Lovelace');
    expect(session.is_admin).toBe(true);
    expect(session.is_system).toBe(true);
    expect(session.is_internal_user).toBe(true);
    expect(session.is_regular_user).toBe(true);
    expect(session.user_settings).toEqual({ id: 4, user_id: { id: 7 } });
    expect(session.user_companies.current_company).toBe(5);
    expect(session.home_action_id).toBe(9);
    expect(session.currencies['1']?.symbol).toBe('$');
    expect(session.bundle_params.lang).toBe('en_US');
    expect(session.view_info.list?.icon).toBe('reorder');
    // The server's registry hash wins over the generated asset hash.
    expect(session.registry_hash).toBe('server-hash');
    expect(session.expires_at).toBe('2027-01-01T00:00:00.000Z');
  });

  test('missing fields fall back to Odoo defaults instead of null', () => {
    const session = toOdooSession({ authenticated: true, uid: '7', name: 'Ada' });
    expect(session.username).toBe('Ada');
    expect(session.partner_id).toBeNull();
    expect(session.is_admin).toBe(false);
    expect(session.active_ids_limit).toBe(20000);
    expect(session.max_file_upload_size).toBe(128 * 1024 * 1024);
    expect(session.quick_login).toBe(true);
    expect(session.view_info).toEqual({});
    expect(session.server_version_info).toEqual([20, 0, 0, 'final', 0, '']);
  });
});
