import { describe, expect, it } from 'bun:test';

import { routes } from './routes';
import type { RpcCall } from './api-client';

function findRoute(call: RpcCall) {
  for (const route of routes) {
    if (route.test?.(call)) return route;
  }
  return undefined;
}

describe('web routes', () => {
  it('routes allow-listed model write methods to call_kw', () => {
    const call: RpcCall = {
      url: '/web/dataset/call_kw/res.partner/web_save',
      model: 'res.partner',
      method: 'web_save',
      args: [[], { name: 'A' }],
      kwargs: { specification: { name: {} } },
      params: {},
    };
    const route = findRoute(call);
    expect(route).toBeDefined();
    expect(route?.request(call)).toEqual({
      path: '/web/dataset/call_kw',
      method: 'POST',
      body: {
        model: 'res.partner',
        method: 'web_save',
        args: [[], { name: 'A' }],
        kwargs: { specification: { name: {} } },
      },
    });
  });

  it('routes product.template write methods to call_kw', () => {
    const call: RpcCall = {
      url: '/web/dataset/call_kw/product.template/web_save',
      model: 'product.template',
      method: 'web_save',
      args: [[], { name: 'Chair' }],
      kwargs: { specification: { name: {} } },
      params: {},
    };
    const route = findRoute(call);
    expect(route?.request(call)).toEqual({
      path: '/web/dataset/call_kw',
      method: 'POST',
      body: {
        model: 'product.template',
        method: 'web_save',
        args: [[], { name: 'Chair' }],
        kwargs: { specification: { name: {} } },
      },
    });
  });

  it('routes account.move write methods to the guarded rewrite dispatcher', () => {
    for (const method of ['create', 'write', 'unlink', 'web_unlink', 'web_save', 'copy']) {
      const call: RpcCall = {
        url: `/web/dataset/call_kw/account.move/${method}`,
        model: 'account.move',
        method,
        args: [],
        kwargs: {},
        params: {},
      };
      expect(findRoute(call)?.request(call)).toEqual({
        path: '/web/dataset/call_kw',
        method: 'POST',
        body: { model: 'account.move', method, args: [], kwargs: {} },
      });
    }
  });

  it('does not route direct account.move.line writes', () => {
    expect(
      findRoute({
        url: '/web/dataset/call_kw/account.move.line/write',
        model: 'account.move.line',
        method: 'write',
        args: [[1], { debit: 1 }],
        kwargs: {},
        params: {},
      }),
    ).toBeUndefined();
  });

  it('routes onchange to call_kw', () => {
    const call: RpcCall = {
      url: '/web/dataset/call_kw/res.company/onchange',
      model: 'res.company',
      method: 'onchange',
      args: [[], {}, [], { name: {} }],
      kwargs: {},
      params: {},
    };
    const route = findRoute(call);
    expect(route?.request(call).path).toBe('/web/dataset/call_kw');
  });
});
