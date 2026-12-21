/**
 * Binary object storage for the rewrite.
 *
 * The interface is one read by key, `read(key)`, returning the object bytes or
 * null when the object does not exist. The S3 implementation runs on Bun's
 * built-in S3 client (`Bun.S3Client`), so no npm dependency is added, and is
 * configured from the env values of the bucket. Credentials never leave the
 * client: errors carry no key or secret.
 *
 * @example
 * const storage = createObjectStorage({
 *   endpoint: 'https://account.r2.cloudflarestorage.com',
 *   bucket: 'odoo',
 *   accessKeyId: 'key',
 *   secretAccessKey: 'secret',
 * });
 * const bytes = storage === null ? null : await storage.read('ab/abcdef');
 */

export { createObjectStorage, s3ObjectStorage } from './lib/object-storage';
export type { ObjectStorage, S3ClientLike, S3FileLike, StorageConfig } from './lib/object-storage';
