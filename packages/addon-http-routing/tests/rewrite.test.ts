// Ports of Odoo 20 addons/http_routing/models/ir_http.py url_rewrite
// (ir_http.py:629-644), with the router replaced by a stub matcher.
import { describe, expect, test } from 'bun:test';

import { urlRewrite } from '../index';
import type { RewriteMatchResult } from '../index';

describe('url_rewrite (ir_http.py:629-644)', () => {
  test('an endpoint match returns the path and endpoint', () => {
    const endpoint = { route: 'x' };
    const result = urlRewrite('/x', () => ({ kind: 'endpoint', endpoint }));
    expect(result).toEqual({ url: '/x', endpoint });
  });

  test('POST first, then GET on MethodNotAllowed', () => {
    const methods: string[] = [];
    const result = urlRewrite('/x', (path, method) => {
      methods.push(method);
      return method === 'POST' ? { kind: 'methodNotAllowed' } : { kind: 'endpoint', endpoint: 1 };
    });
    expect(methods).toEqual(['POST', 'GET']);
    expect(result).toEqual({ url: '/x', endpoint: 1 });
  });

  test('NotFound keeps the path and has no endpoint', () => {
    expect(urlRewrite('/x', () => ({ kind: 'notFound' }))).toEqual({
      url: '/x',
      endpoint: null,
    });
  });

  test('a redirect drops exactly seven characters (the http scheme) and the query', () => {
    const seen: string[] = [];
    const result = urlRewrite('/old', (path) => {
      seen.push(path);
      if (path === '/old') {
        return { kind: 'redirect', newUrl: 'http://example.com/new?x=1' };
      }
      return { kind: 'endpoint', endpoint: 'final' };
    });
    // Odoo slices [7:], so the host survives the "remove scheme" step.
    expect(seen).toEqual(['/old', 'example.com/new']);
    expect(result).toEqual({ url: 'example.com/new', endpoint: 'final' });
  });

  test('a redirect to a missing path reports the sliced path', () => {
    const result = urlRewrite('/old', (path): RewriteMatchResult =>
      path === '/old'
        ? { kind: 'redirect', newUrl: 'http://example.com/new' }
        : { kind: 'notFound' },
    );
    expect(result).toEqual({ url: 'example.com/new', endpoint: null });
  });

  test('query args reach the matcher', () => {
    let received: unknown;
    urlRewrite(
      '/x',
      (_path, _method, queryArgs) => {
        received = queryArgs;
        return { kind: 'notFound' };
      },
      { a: 1 },
    );
    expect(received).toEqual({ a: 1 });
  });
});
