import { describe, expect, test } from 'bun:test';

import { REGISTRY_HASH } from '../src/generated/registry-hash';
import { toOdooSession } from '../src/core/session';

describe('toOdooSession', () => {
  test('an anonymous API session maps to an empty Odoo session', () => {
    const session = toOdooSession({ authenticated: false, user: null, expiresAt: null });
    expect(session.uid).toBeNull();
    expect(session.user_id).toBe(false);
    expect(session.name).toBe('');
    expect(session.authenticated).toBe(false);
    expect(session.is_public).toBe(false);
    expect(session.is_internal_user).toBe(false);
    expect(session.registry_hash).toBe(REGISTRY_HASH);
    // Odoo's client requires a current company, even when the API has none.
    expect(session.user_companies.current_company).toBe(1);
    expect(session.user_companies.allowed_companies[1]).toEqual({ id: 1, name: 'Odoo' });
    expect(session.user_context).toEqual({});
  });

  test('an authenticated user fills the Odoo 20 fields the web client reads', () => {
    const session = toOdooSession({
      authenticated: true,
      expiresAt: '2027-01-01T00:00:00.000Z',
      user: {
        id: '7',
        name: 'Ada',
        email: 'ada@example.com',
        partnerId: 3,
        isAdmin: true,
        groupIds: [1, 2, 'x'],
        companyId: 5,
      },
    });
    expect(session.uid).toBe('7');
    expect(session.user_id).toEqual(['7', 'Ada']);
    expect(session.username).toBe('ada@example.com');
    expect(session.partner_id).toBe(3);
    expect(session.is_admin).toBe(true);
    // An admin is a system user and internal, never public.
    expect(session.is_system).toBe(true);
    expect(session.is_public).toBe(false);
    expect(session.is_internal_user).toBe(true);
    expect(session.user_companies?.current_company).toBe(5);
    expect(session.expires_at).toBe('2027-01-01T00:00:00.000Z');
  });

  test('snake_case user fields are accepted too', () => {
    const session = toOdooSession({
      authenticated: true,
      expiresAt: null,
      user: {
        id: 2,
        partner_id: 9,
        is_admin: false,
        is_public: true,
        groups: { 'base.group_user': 1 },
        user_context: { lang: 'en_US' },
        company_id: 4,
      },
    });
    expect(session.uid).toBe(2);
    expect(session.partner_id).toBe(9);
    expect(session.is_admin).toBe(false);
    expect(session.is_public).toBe(true);
    expect(session.is_internal_user).toBe(false);
    expect(session.groups).toEqual({ 'base.group_user': 1 });
    expect(session.user_context).toEqual({ lang: 'en_US' });
    expect(session.user_companies?.current_company).toBe(4);
  });
});
