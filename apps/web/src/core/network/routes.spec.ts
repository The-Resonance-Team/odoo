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
