import { describe, expect, test } from 'bun:test';

import { toOdooSession } from '../src/core/session';

describe('toOdooSession', () => {
  test('an anonymous API session maps to an empty Odoo session', () => {
    const session = toOdooSession({ authenticated: false, user: null, expiresAt: null });
    expect(session.uid).toBeNull();
    expect(session.user_id).toBe(false);
    expect(session.name).toBe('');
    expect(session.authenticated).toBe(false);
    expect(session.registry_hash).toBe('odoo-rewrite');
    // Odoo's client requires a current company, even when the API has none.
    expect(session.user_companies.current_company).toBe(1);
    expect(session.user_companies.allowed_companies[1]).toEqual({ id: 1, name: 'Odoo' });
    expect(session.user_context).toEqual({});
  });

  test('an authenticated user fills the fields the web client reads', () => {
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
    expect(session.is_system_user).toBe(true);
    expect(session.group_ids).toEqual([1, 2]);
    expect(session.user_companies?.current_company).toBe(5);
    expect(session.expires_at).toBe('2027-01-01T00:00:00.000Z');
  });

  test('snake_case user fields are accepted too', () => {
    const session = toOdooSession({
      authenticated: true,
      expiresAt: null,
      user: { id: 2, partner_id: 9, is_admin: false, company_id: 4 },
    });
    expect(session.uid).toBe(2);
    expect(session.partner_id).toBe(9);
    expect(session.is_admin).toBe(false);
    expect(session.user_companies?.current_company).toBe(4);
  });
});
