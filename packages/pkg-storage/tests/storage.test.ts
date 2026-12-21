import { describe, expect, test } from 'bun:test';

import { createObjectStorage, s3ObjectStorage } from '../index';
import type { S3ClientLike } from '../index';

const CONFIG = {
  endpoint: 'https://s3.example.invalid',
  region: 'auto',
  bucket: 'odoo',
  accessKeyId: 'key',
  secretAccessKey: 'secret',
};

/** An in-memory S3 client: objects by key, and the keys it was asked for. */
function fakeClient(objects: ReadonlyMap<string, Uint8Array>) {
  const reads: string[] = [];
  const client: S3ClientLike = {
    file(key) {
      reads.push(key);
      return {
        exists: async () => objects.has(key),
        bytes: async () => {
          const bytes = objects.get(key);
          if (bytes === undefined) throw new Error('bytes read of a missing object');
          return bytes;
        },
      };
    },
  };
  return { client, reads };
}

describe('object storage', () => {
  test('read returns the bytes of an existing object', async () => {
    const { client, reads } = fakeClient(new Map([['ab/key', new Uint8Array([1, 2, 3])]]));
    expect(await s3ObjectStorage(client).read('ab/key')).toEqual(new Uint8Array([1, 2, 3]));
    expect(reads).toEqual(['ab/key']);
  });

  test('read returns null for a missing object without fetching it', async () => {
    const { client } = fakeClient(new Map());
    expect(await s3ObjectStorage(client).read('ab/missing')).toBeNull();
  });

  test('an existing empty object reads as empty bytes, not null', async () => {
    const { client } = fakeClient(new Map([['ab/empty', new Uint8Array()]]));
    expect(await s3ObjectStorage(client).read('ab/empty')).toEqual(new Uint8Array());
  });

  test('no storage is built without a complete bucket config', () => {
    expect(createObjectStorage(null)).toBeNull();
    expect(createObjectStorage({})).toBeNull();
    expect(
      createObjectStorage({ endpoint: CONFIG.endpoint, bucket: CONFIG.bucket, accessKeyId: 'k' }),
    ).toBeNull();
  });

  test('a complete config builds a storage on Bun S3', () => {
    expect(createObjectStorage(CONFIG)).not.toBeNull();
  });
});
