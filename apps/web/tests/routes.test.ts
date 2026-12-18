import { describe, expect, test } from 'bun:test';

import { ApiClient } from '../src/core/network/api-client';
import { routes } from '../src/core/network/routes';

function recordingClient() {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetchImpl = (async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return new Response(JSON.stringify({ ok: true }));
  }) as unknown as typeof fetch;
  return { calls, client: new ApiClient({ baseUrl: 'http://api.test', fetch: fetchImpl, routes }) };
}

describe('routes', () => {
  test("the authenticate call posts Odoo's db/login/password body", async () => {
    const { calls, client } = recordingClient();
    await client.rpc('/web/session/authenticate', {
      db: 'odoo',
      login: 'admin',
      password: 'admin',
    });
    expect(calls[0]?.url).toBe('http://api.test/web/session/authenticate');
    expect(calls[0]?.init?.method).toBe('POST');
    expect(JSON.parse(String(calls[0]?.init?.body))).toEqual({
      db: 'odoo',
      login: 'admin',
      password: 'admin',
    });
  });

  test('the session bootstrap reads GET /session', async () => {
    const { calls, client } = recordingClient();
    await client.rpc('/web/session/get_session_info', {});
    expect(calls[0]?.url).toBe('http://api.test/session');
    expect(calls[0]?.init?.method).toBe('GET');
  });

  test('the translations call forwards lang to the API', async () => {
    const { calls, client } = recordingClient();
    await client.rpc('/web/webclient/translations', { hash: '', lang: 'vi_VN' });
    expect(calls[0]?.url).toBe('http://api.test/web/webclient/translations?lang=vi_VN');
  });
});
