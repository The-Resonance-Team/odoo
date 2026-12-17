import { describe, expect, test } from 'bun:test';

import { ApiClient, type ApiRoute, UnmappedRpcError } from '../src/core/network/api-client';
import { installRpcBridge, type RpcTransport } from '../src/core/network/rpc-bridge';

const route: ApiRoute = {
  match: { url: '/web/session/get_session_info' },
  request: () => ({ path: '/session' }),
};

const client = (fetchImpl: typeof fetch) =>
  new ApiClient({ baseUrl: 'http://api.test', fetch: fetchImpl, routes: [route] });

const fakeTransport = (): RpcTransport & { calls: string[] } => {
  const calls: string[] = [];
  return {
    calls,
    _rpc: async (url: string) => {
      calls.push(url);
      return 'legacy';
    },
  };
};

describe('installRpcBridge', () => {
  test('a mapped call goes through the API client, not the legacy transport', async () => {
    const urls: string[] = [];
    const fetchImpl = (async (url: string) => {
      urls.push(url);
      return new Response(JSON.stringify({ uid: 7 }));
    }) as unknown as typeof fetch;
    const transport = fakeTransport();
    const restore = installRpcBridge({ transport, client: client(fetchImpl) });
    try {
      expect(await transport._rpc('/web/session/get_session_info', {})).toEqual({ uid: 7 });
      expect(urls).toEqual(['http://api.test/session']);
      expect(transport.calls).toEqual([]);
    } finally {
      restore();
    }
  });

  test('an unmapped call falls back to the legacy transport in migration mode', async () => {
    const fetchImpl = (async () => new Response('{}')) as unknown as typeof fetch;
    const transport = fakeTransport();
    const restore = installRpcBridge({ transport, client: client(fetchImpl), fallback: true });
    try {
      expect(await transport._rpc('/web/dataset/call_kw/res.partner/read', { args: [[1]] })).toBe(
        'legacy',
      );
      expect(transport.calls).toEqual(['/web/dataset/call_kw/res.partner/read']);
    } finally {
      restore();
    }
  });

  test('an unmapped call without fallback fails with the parsed call', async () => {
    const fetchImpl = (async () => new Response('{}')) as unknown as typeof fetch;
    const transport = fakeTransport();
    const restore = installRpcBridge({ transport, client: client(fetchImpl) });
    try {
      const promise = transport._rpc('/web/dataset/call_kw/res.partner/read', { args: [[1]] });
      await expect(promise).rejects.toBeInstanceOf(UnmappedRpcError);
      await promise.catch((error: UnmappedRpcError) => {
        expect(error.call.model).toBe('res.partner');
        expect(error.call.method).toBe('read');
      });
    } finally {
      restore();
    }
  });
});
