import { describe, expect, test } from 'bun:test';

import {
  ApiClient,
  parseRpcCall,
  UnmappedRpcError,
  type ApiRoute,
  type RpcCall,
} from '../src/core/network/api-client';
import {
  ROUTED_WRITE_METHODS,
  ROUTED_METHODS,
  ROUTED_MODELS,
  routes,
} from '../src/core/network/routes';
import { installRpcBridge, type RpcTransport } from '../src/core/network/rpc-bridge';

function recordingClient() {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetchImpl = (async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return new Response(JSON.stringify({ ok: true }));
  }) as unknown as typeof fetch;
  return { calls, client: new ApiClient({ baseUrl: 'http://api.test', fetch: fetchImpl, routes }) };
}

const callKwCall = (model: string, method: string): RpcCall =>
  parseRpcCall(`/web/dataset/call_kw/${model}/${method}`, {
    model,
    method,
    args: [],
    kwargs: {},
  });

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

  test('the version_info ping of the home action is routed', async () => {
    const { calls, client } = recordingClient();
    await client.rpc('/web/webclient/version_info', {});
    expect(calls[0]?.url).toBe('http://api.test/web/webclient/version_info');
    expect(calls[0]?.init?.method).toBe('POST');
  });

  test('the menu and action bootstrap calls keep their routes', () => {
    const { client } = recordingClient();
    expect(client.routeFor(parseRpcCall('/web/webclient/load_menus', {}))).toBeDefined();
    expect(client.routeFor(parseRpcCall('/web/action/load', { action_id: 1 }))).toBeDefined();
    expect(client.routeFor(parseRpcCall('/web/webclient/translations', {}))).toBeDefined();
  });

  test('a generic model read goes to call_kw with the parsed body', async () => {
    const { calls, client } = recordingClient();
    await client.rpc('/web/dataset/call_kw/res.company/get_views', {
      model: 'res.company',
      method: 'get_views',
      args: [],
      kwargs: { views: [[false, 'form']] },
    });
    expect(calls[0]?.url).toBe('http://api.test/web/dataset/call_kw');
    expect(calls[0]?.init?.method).toBe('POST');
    expect(JSON.parse(String(calls[0]?.init?.body))).toEqual({
      model: 'res.company',
      method: 'get_views',
      args: [],
      kwargs: { views: [[false, 'form']] },
    });
  });

  test('the model-specific boot reads are routed too', () => {
    const { client } = recordingClient();
    expect(client.routeFor(callKwCall('res.users', 'has_group'))).toBeDefined();
    expect(client.routeFor(callKwCall('res.lang', 'get_installed'))).toBeDefined();
    expect(client.routeFor(callKwCall('res.currency', 'get_all_currencies'))).toBeDefined();
    expect(client.routeFor(callKwCall('ir.http', 'lazy_session_info'))).toBeDefined();
    expect(client.routeFor(callKwCall('ir.model', 'display_name_for'))).toBeDefined();
    expect(client.routeFor(callKwCall('ir.model', 'get_available_models'))).toBeDefined();
  });

  test('the migrated reference models read through the generic surface', () => {
    const { client } = recordingClient();
    for (const model of ['res.partner', 'ir.model', 'ir.attachment']) {
      expect(client.routeFor(callKwCall(model, 'read'))).toBeDefined();
      expect(client.routeFor(callKwCall(model, 'search_read'))).toBeDefined();
    }
    expect(client.routeFor(callKwCall('res.partner', 'search'))).toBeDefined();
  });

  test('every allow-listed model has a route for every generic read method', () => {
    const { client } = recordingClient();
    for (const model of ROUTED_MODELS) {
      for (const method of ROUTED_METHODS) {
        expect(client.routeFor(callKwCall(model, method))).toBeDefined();
      }
    }
  });

  for (const method of ROUTED_WRITE_METHODS) {
    test(`res.partner.${method} goes to call_kw with the parsed body`, async () => {
      const { calls, client } = recordingClient();
      const args = [[1, 2], { name: 'Alice' }];
      const kwargs = { context: { lang: 'en_US' } };
      await client.rpc(`/web/dataset/call_kw/res.partner/${method}`, {
        model: 'res.partner',
        method,
        args,
        kwargs,
      });
      expect(calls[0]?.url).toBe('http://api.test/web/dataset/call_kw');
      expect(calls[0]?.init?.method).toBe('POST');
      expect(JSON.parse(String(calls[0]?.init?.body))).toEqual({
        model: 'res.partner',
        method,
        args,
        kwargs,
      });
    });
  }

  test('onchange maps for another routed model', async () => {
    const { calls, client } = recordingClient();
    await client.rpc('/web/dataset/call_kw/res.company/onchange', {
      model: 'res.company',
      method: 'onchange',
      args: [[1], { name: 'Acme' }, ['name'], {}],
      kwargs: {},
    });
    expect(calls[0]?.url).toBe('http://api.test/web/dataset/call_kw');
    expect(JSON.parse(String(calls[0]?.init?.body))).toEqual({
      model: 'res.company',
      method: 'onchange',
      args: [[1], { name: 'Acme' }, ['name'], {}],
      kwargs: {},
    });
  });

  test('a write on a non-writable model stays unmapped and falls back', async () => {
    const { client } = recordingClient();
    const legacy: string[] = [];
    const transport: RpcTransport = {
      _rpc: async (url: string) => {
        legacy.push(url);
        return 'legacy';
      },
    };
    const restore = installRpcBridge({ transport, client, fallback: true });
    try {
      const results = await Promise.all(
        ROUTED_WRITE_METHODS.filter((method) => method !== 'onchange').map(async (method) => {
          const call = callKwCall('ir.ui.menu', method);
          expect(client.routeFor(call)).toBeUndefined();
          await expect(client.rpc(call.url, call.params)).rejects.toBeInstanceOf(UnmappedRpcError);
          return transport._rpc(call.url, call.params);
        }),
      );
      expect(results).toEqual(
        ROUTED_WRITE_METHODS.filter((method) => method !== 'onchange').map(() => 'legacy'),
      );
      expect(legacy).toHaveLength(ROUTED_WRITE_METHODS.length - 1);
    } finally {
      restore();
    }
  });

  test('a write method has no route on a non-writable model, so it stays on the legacy transport', () => {
    const { client } = recordingClient();
    for (const method of ['create', 'write', 'unlink', 'web_save']) {
      expect(client.routeFor(callKwCall('account.move.line', method))).toBeUndefined();
    }
  });

  test('a model outside the allow-list has no route', () => {
    const { client } = recordingClient();
    expect(client.routeFor(callKwCall('mail.message', 'read'))).toBeUndefined();
  });

  test('the parameterized image path is routed', () => {
    const { client } = recordingClient();
    expect(client.routeFor(parseRpcCall('/web/image/res.partner/5/avatar_128'))).toBeDefined();
    expect(client.routeFor(parseRpcCall('/web/image/ir.attachment/3/raw/cover.png'))).toBeDefined();
    expect(client.routeFor(parseRpcCall('/web/image/res.partner/5'))).toBeUndefined();
  });

  test('an exact url match wins over a parameterized pattern', () => {
    const pattern: ApiRoute = {
      match: { url: '/web/:controller/load' },
      request: () => ({ path: '/pattern' }),
    };
    const exact: ApiRoute = {
      match: { url: '/web/action/load' },
      request: () => ({ path: '/exact' }),
    };
    const client = new ApiClient({ routes: [pattern, exact] });
    expect(client.routeFor(parseRpcCall('/web/action/load'))).toBe(exact);
    expect(client.routeFor(parseRpcCall('/web/other/load'))).toBe(pattern);
  });

  test('an unlisted controller path has no route', () => {
    const { client } = recordingClient();
    expect(client.routeFor(parseRpcCall('/web/action/run', { action_id: 1 }))).toBeUndefined();
    expect(
      client.routeFor(parseRpcCall('/web/dataset/call_button/res.partner/action_save', {})),
    ).toBeUndefined();
  });
});
