import { describe, expect, test } from 'bun:test';

import { buildOAuthState, buildProviderAuthLink, enabledProviders } from '../index';

// Odoo 20 source: odoo-old/addons/auth_oauth/controllers/main.py:30-47.
// The expected link was produced by running the Odoo pipeline in Python:
// json.dumps(state) then werkzeug's url_encode(params) (urllib.parse here).

const URL_ROOT = 'http://localhost:8069/';

describe('buildProviderAuthLink (main.py:30-47)', () => {
  test('builds the provider authorization link like Odoo', () => {
    const state = buildOAuthState({
      db: 'db1',
      providerId: 7,
      redirect: '/odoo',
      urlRoot: URL_ROOT,
    });
    expect(
      buildProviderAuthLink(
        {
          clientId: 'client-123',
          authEndpoint: 'https://accounts.example.com/oauth2/auth',
          scope: 'openid profile email',
        },
        { urlRoot: URL_ROOT, state },
      ),
    ).toBe(
      'https://accounts.example.com/oauth2/auth?response_type=token&client_id=client-123&redirect_uri=http%3A%2F%2Flocalhost%3A8069%2Fauth_oauth%2Fsignin&scope=openid+profile+email&state=%7B%22d%22%3A+%22db1%22%2C+%22p%22%3A+7%2C+%22r%22%3A+%22http%253A%252F%252Flocalhost%253A8069%252Fodoo%22%7D',
    );
  });

  test('the callback is the request root plus auth_oauth/signin', () => {
    const state = buildOAuthState({
      db: 'db1',
      providerId: 7,
      urlRoot: URL_ROOT,
    });
    const link = buildProviderAuthLink(
      { clientId: 'c', authEndpoint: 'https://example.com/auth', scope: 's' },
      { urlRoot: URL_ROOT, state },
    );
    expect(link).toContain('redirect_uri=http%3A%2F%2Flocalhost%3A8069%2Fauth_oauth%2Fsignin');
    expect(link.startsWith('https://example.com/auth?')).toBe(true);
  });
});

describe('enabledProviders (main.py:30-34)', () => {
  test('keeps only the enabled providers, in order', () => {
    expect(
      enabledProviders([
        { name: 'a', enabled: true },
        { name: 'b' },
        { name: 'c', enabled: false },
        { name: 'd', enabled: true },
      ]),
    ).toEqual([
      { name: 'a', enabled: true },
      { name: 'd', enabled: true },
    ]);
  });
});
