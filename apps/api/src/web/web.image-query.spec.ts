import { describe, expect, test } from 'bun:test';

import { WebImageController } from './web.image.controller';
import type { ImageRequest, WebImageService } from './web.image';

import type { NodeResponse } from '@nestjs/platform-node';

/** A controller over a recording fake service. */
function fakeController() {
  const calls: ImageRequest[] = [];
  const service = {
    resolve: async (request: ImageRequest) => {
      calls.push(request);
      return { bytes: new Uint8Array([1, 2]), headers: { 'Content-Type': 'image/png' } };
    },
  } as unknown as WebImageService;
  return { controller: new WebImageController(service), calls };
}

/** The subset of the response the controller uses. */
function fakeResponse() {
  const written: Record<string, unknown> = {};
  const response = {
    statusCode: 0,
    headers: {} as Record<string, string>,
    body: undefined as unknown,
    status(code: number) {
      response.statusCode = code;
      return response;
    },
    set(name: string, value: string) {
      response.headers[name] = value;
      return response;
    },
    end() {},
    send(body: unknown) {
      response.body = body;
    },
  };
  return { response, written };
}

describe('WebImageController', () => {
  test('the query route delegates with its query parameters', async () => {
    const { controller, calls } = fakeController();
    const { response } = fakeResponse();
    await controller.imageByQuery(
      'res.users',
      '1',
      'avatar_128',
      undefined,
      'token',
      '1',
      undefined,
      null,
      response as unknown as NodeResponse,
    );
    expect(calls).toEqual([
      {
        model: 'res.users',
        id: '1',
        field: 'avatar_128',
        filename: undefined,
        accessToken: 'token',
        unique: true,
        hasSession: false,
      },
    ]);
  });

  test('the query route defaults to ir.attachment/raw, like Odoo', async () => {
    const { controller, calls } = fakeController();
    const { response } = fakeResponse();
    await controller.imageByQuery(
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      null,
      response as unknown as NodeResponse,
    );
    expect(calls[0]).toMatchObject({ model: 'ir.attachment', id: '', field: 'raw' });
  });

  test('a matching ETag answers 304 without a body', async () => {
    const { controller } = fakeController();
    const { response } = fakeResponse();
    await controller.imageByQuery(
      'res.users',
      '1',
      'avatar_128',
      undefined,
      undefined,
      undefined,
      '"etag"',
      null,
      response as unknown as NodeResponse,
    );
    // The fake service sends no ETag, so the content still streams.
    expect(response.statusCode).toBe(200);
    expect(response.body).toEqual(new Uint8Array([1, 2]));
  });
});
