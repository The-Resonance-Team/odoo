import { describe, expect, test } from 'bun:test';

import {
  JSON2_NOT_FOUND_MESSAGE,
  type Json2CallInput,
  json2ParameterDefaults,
  json2RpcReadonly,
  planJson2Call,
} from '../index';

// Odoo 20 source: odoo-old/addons/rpc/controllers/json2.py
//   _web_json_2_rpc_readonly :22-34, web_json_2_404 :44-46, web_json_2_rpc :57-90.
// The method resolution is odoo/orm/models.py get_public_method :199-226; the
// caller reports its outcome.

function call(overrides: Partial<Json2CallInput> = {}): Json2CallInput {
  return {
    model: 'res.partner',
    method: 'search_read',
    modelExists: true,
    methodState: 'public',
    isApiModel: false,
    ids: [],
    signatureAccepts: true,
    ...overrides,
  };
}

describe('json2RpcReadonly', () => {
  test('a missing model or method is readonly, so the 404 needs no write cursor', () => {
    expect(json2RpcReadonly({ modelExists: false, mro: [] })).toBe(true);
  });

  test('the first MRO class with the method and _readonly decides', () => {
    expect(
      json2RpcReadonly({
        modelExists: true,
        mro: [
          { hasMethod: true, readonly: true },
          { hasMethod: true, readonly: false },
        ],
      }),
    ).toBe(true);
  });

  test('a class with the method but no _readonly is skipped', () => {
    expect(
      json2RpcReadonly({
        modelExists: true,
        mro: [{ hasMethod: true }, { hasMethod: true, readonly: true }],
      }),
    ).toBe(true);
  });

  test('a class without the method is skipped', () => {
    expect(
      json2RpcReadonly({
        modelExists: true,
        mro: [
          { hasMethod: false, readonly: true },
          { hasMethod: true, readonly: false },
        ],
      }),
    ).toBe(false);
  });

  test('false when no class decides', () => {
    expect(
      json2RpcReadonly({
        modelExists: true,
        mro: [{ hasMethod: true }, { hasMethod: false, readonly: true }],
      }),
    ).toBe(false);
  });
});

describe('planJson2Call', () => {
  test('a public method with a bindable signature is accepted', () => {
    expect(planJson2Call(call())).toEqual({ ok: true });
  });

  test('a missing model is a 404 naming the model', () => {
    expect(planJson2Call(call({ modelExists: false }))).toEqual({
      ok: false,
      status: 404,
      message: "the model 'res.partner' does not exist",
    });
  });

  test('the model is checked before the method', () => {
    expect(planJson2Call(call({ modelExists: false, methodState: 'missing' }))).toEqual({
      ok: false,
      status: 404,
      message: "the model 'res.partner' does not exist",
    });
  });

  test('a missing method is a 404 naming model and method', () => {
    expect(planJson2Call(call({ methodState: 'missing' }))).toEqual({
      ok: false,
      status: 404,
      message: "The method 'res.partner.search_read' does not exist",
    });
  });

  test('a private method is a 403', () => {
    expect(planJson2Call(call({ methodState: 'private' }))).toEqual({
      ok: false,
      status: 403,
      message: "Private methods (such as 'res.partner.search_read') cannot be called remotely.",
    });
  });

  test('a method that cannot be called remotely is a 403', () => {
    expect(planJson2Call(call({ methodState: 'not-remote' }))).toEqual({
      ok: false,
      status: 403,
      message: "The method 'res.partner.search_read' cannot be called remotely.",
    });
  });

  test('ids on an api.model method are a 422', () => {
    expect(planJson2Call(call({ isApiModel: true, ids: [1, 2] }))).toEqual({
      ok: false,
      status: 422,
      message: 'cannot call res.partner.search_read with ids',
    });
  });

  test('ids on a regular method are allowed', () => {
    expect(planJson2Call(call({ ids: [1, 2] }))).toEqual({ ok: true });
  });

  test('no ids on an api.model method are allowed', () => {
    expect(planJson2Call(call({ isApiModel: true }))).toEqual({ ok: true });
  });

  test('the ids check runs before argument binding', () => {
    expect(
      planJson2Call(
        call({
          isApiModel: true,
          ids: [1],
          signatureAccepts: false,
          bindErrorMessage: 'missing arg',
        }),
      ),
    ).toEqual({
      ok: false,
      status: 422,
      message: 'cannot call res.partner.search_read with ids',
    });
  });

  test('a signature mismatch is a 422 with the TypeError message', () => {
    expect(
      planJson2Call(
        call({
          signatureAccepts: false,
          bindErrorMessage: "missing a required argument: 'domain'",
        }),
      ),
    ).toEqual({
      ok: false,
      status: 422,
      message: "missing a required argument: 'domain'",
    });
  });
});

describe('json2 route helpers', () => {
  test('the 404 message points at the POST route', () => {
    expect(JSON2_NOT_FOUND_MESSAGE).toBe('Did you mean POST /json/2/<model>/<method>?');
  });

  test('the parameter defaults are an empty ids list and context', () => {
    expect(json2ParameterDefaults()).toEqual({ ids: [], context: {} });
  });
});
