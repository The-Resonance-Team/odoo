import { describe, expect, test } from 'bun:test';

import { ApiClient } from '../src/core/network/api-client';
import { installHttpBridge } from '../src/core/network/http-bridge';
import { routes } from '../src/core/network/routes';

import type { FetchLike } from '../src/core/network/http-bridge';

const httpRoutes = routes.filter((route) => route.http === true);

function bridge(fetchImpl: FetchLike) {
  const calls: string[] = [];
  const original: FetchLike = async (input) => {
    calls.push(String(input));
    return new Response('legacy');
  };
  const target = { fetch: original };
  const client = new ApiClient({
    baseUrl: 'http://api.test',
    fetch: fetchImpl as typeof fetch,
    routes: httpRoutes,
  });
  const restore = installHttpBridge({ target, client, base: 'http://web.test' });
  return { calls, restore, target };
}

describe('installHttpBridge', () => {
  test('logout goes through the route registry and exposes the redirect as response.url', async () => {
    const urls: string[] = [];
    const fetchImpl = (async (url: string) => {
      urls.push(url);
      return new Response(JSON.stringify({ redirect: '/web/login' }));
    }) as unknown as FetchLike;
    const { calls, restore, target } = bridge(fetchImpl);
    try {
      const response = await target.fetch('/web/session/logout', { method: 'POST' });
      expect(urls).toEqual(['http://api.test/web/session/logout']);
      expect(await response.json()).toEqual({ redirect: '/web/login' });
      expect(response.url).toBe('/web/login');
      expect(calls).toEqual([]);
    } finally {
      restore();
    }
  });

  test('the translations fetch keeps its lang query param', async () => {
    const urls: string[] = [];
    const fetchImpl = (async (url: string) => {
      urls.push(url);
      return new Response(JSON.stringify({ hash: '', modules: {} }));
    }) as unknown as FetchLike;
    const { restore, target } = bridge(fetchImpl);
    try {
      const response = await target.fetch('/web/webclient/translations?hash=&lang=vi_VN');
      expect(urls).toEqual(['http://api.test/web/webclient/translations?lang=vi_VN']);
      expect(await response.json()).toEqual({ hash: '', modules: {} });
    } finally {
      restore();
    }
  });

  test('an image fetch keeps the binary response and its headers', async () => {
    const bytes = new Uint8Array([137, 80, 78, 71]);
    const urls: string[] = [];
    const fetchImpl = (async (url: string) => {
      urls.push(url);
      return new Response(bytes, {
        status: 200,
        headers: { 'Content-Type': 'image/png', ETag: '"abc"' },
      });
    }) as unknown as FetchLike;
    const { restore, target } = bridge(fetchImpl);
    try {
      const response = await target.fetch('/web/image/res.partner/5/avatar_128?unique=1');
      expect(urls).toEqual(['http://api.test/web/image/res.partner/5/avatar_128?unique=1']);
      expect(response.headers.get('Content-Type')).toBe('image/png');
      expect(response.headers.get('ETag')).toBe('"abc"');
      expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
    } finally {
      restore();
    }
  });

  test('an unregistered URL keeps the original fetch', async () => {
    const fetchImpl = (async () => new Response('{}')) as unknown as FetchLike;
    const { calls, restore, target } = bridge(fetchImpl);
    try {
      const response = await target.fetch('/some/other/path');
      expect(await response.text()).toBe('legacy');
      expect(calls).toEqual(['/some/other/path']);
    } finally {
      restore();
    }
  });
});
