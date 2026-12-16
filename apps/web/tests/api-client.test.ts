import { describe, expect, test } from 'bun:test';

import {
  ApiClient,
  ApiError,
  type ApiRoute,
  parseRpcCall,
  UnmappedRpcError,
} from '../src/core/network/api-client';

describe('parseRpcCall', () => {
  test('the short call_kw form splits the model and method from the url', () => {
    const call = parseRpcCall('/web/dataset/call_kw/res.currency/search_read', {
      args: [[['id', '!=', false]]],
      kwargs: { fields: ['name'] },
    });
    expect(call.model).toBe('res.currency');
    expect(call.method).toBe('search_read');
    expect(call.args).toEqual([[['id', '!=', false]]]);
    expect(call.kwargs).toEqual({ fields: ['name'] });
  });

  test('the long call_kw form reads the model and method from the params', () => {
    const call = parseRpcCall('/web/dataset/call_kw', {
      model: 'res.partner',
      method: 'read',
      args: [[1]],
      kwargs: {},
    });
    expect(call.model).toBe('res.partner');
    expect(call.method).toBe('read');
  });

  test('another controller path keeps its params untouched', () => {
    const call = parseRpcCall('/web/action/load', { action_id: 7 });
    expect(call.model).toBeUndefined();
    expect(call.params).toEqual({ action_id: 7 });
  });
});

describe('ApiClient', () => {
  const route: ApiRoute = {
    match: { model: 'res.currency', method: 'search_read' },
    request: (call) => ({
      path: '/tax-rate-version/split/preview',
      method: 'POST',
      body: { domain: call.args[0] ?? [], fields: call.kwargs.fields ?? [] },
    }),
  };

  const client = (fetchImpl: typeof fetch, routes: readonly ApiRoute[] = [route]) =>
    new ApiClient({
      baseUrl: 'http://api.test',
      fetch: fetchImpl,
      routes,
      csrfToken: () => 'csrf-token',
    });

  test('a mapped call goes to the REST endpoint with the session credentials', async () => {
    const seen: { url?: string; init?: RequestInit } = {};
    const fetchImpl = (async (url: string, init: RequestInit) => {
      seen.url = url;
      seen.init = init;
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as unknown as typeof fetch;
    const result = await client(fetchImpl).rpc('/web/dataset/call_kw/res.currency/search_read', {
      args: [[['id', '!=', false]]],
      kwargs: { fields: ['name'] },
    });
    expect(result).toEqual({ ok: true });
    expect(seen.url).toBe('http://api.test/tax-rate-version/split/preview');
    expect(seen.init?.method ?? null).toBe('POST');
    const headers = (seen.init?.headers ?? {}) as Record<string, string>;
    expect(headers['X-CSRF-Token']).toBe('csrf-token');
    const sentBody = seen.init?.body;
    expect(typeof sentBody).toBe('string');
    expect(JSON.parse(sentBody as string)).toEqual({
      domain: [['id', '!=', false]],
      fields: ['name'],
    });
  });

  test('an unmapped call fails with the parsed call', async () => {
    const fetchImpl = (async () => new Response('{}')) as unknown as typeof fetch;
    const promise = client(fetchImpl).rpc('/web/dataset/call_kw/res.partner/read', { args: [[1]] });
    await expect(promise).rejects.toBeInstanceOf(UnmappedRpcError);
    await promise.catch((error: UnmappedRpcError) => {
      expect(error.call.model).toBe('res.partner');
      expect(error.call.method).toBe('read');
    });
  });

  test('an HTTP error becomes an ApiError with the payload', async () => {
    const fetchImpl = (async () =>
      new Response(JSON.stringify({ message: 'forbidden' }), {
        status: 403,
        statusText: 'Forbidden',
      })) as unknown as typeof fetch;
    const promise = client(fetchImpl).rpc('/web/dataset/call_kw/res.currency/search_read', {});
    await expect(promise).rejects.toBeInstanceOf(ApiError);
    await promise.catch((error: ApiError) => {
      expect(error.status).toBe(403);
      expect(error.payload).toEqual({ message: 'forbidden' });
    });
  });
});
