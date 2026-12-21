/**
 * The object-storage seam: read one immutable blob by its key.
 *
 * Implementations return null for a missing object instead of throwing, so a
 * caller can tell "no bytes" from a transport failure without matching error
 * shapes. A failure of the bucket itself (network, credentials) still throws.
 */
export interface ObjectStorage {
  read(key: string): Promise<Uint8Array | null>;
}

/** What an S3 read needs from a file handle; Bun's S3File satisfies it. */
export interface S3FileLike {
  exists(): Promise<boolean>;
  bytes(): Promise<Uint8Array>;
}

/**
 * The subset of `Bun.S3Client` the storage reads through. Tests pass a fake
 * object map instead of reaching a real endpoint.
 */
export interface S3ClientLike {
  file(key: string): S3FileLike;
}

/**
 * The env values of the S3 bucket. Every value is optional so an incomplete
 * environment is a normal "not configured" state, never a boot failure of a
 * caller that only wants to know whether the bucket exists.
 */
export interface StorageConfig {
  readonly endpoint?: string;
  readonly region?: string;
  readonly bucket?: string;
  readonly accessKeyId?: string;
  readonly secretAccessKey?: string;
}

/**
 * An ObjectStorage over any S3-like client. A missing object is one HEAD that
 * answers false; an existing object is one GET, so an empty object reads as an
 * empty Uint8Array, not as null.
 */
export function s3ObjectStorage(client: S3ClientLike): ObjectStorage {
  return {
    async read(key: string): Promise<Uint8Array | null> {
      const file = client.file(key);
      if (!(await file.exists())) {
        return null;
      }
      return await file.bytes();
    },
  };
}

/**
 * The S3 storage of the env config, or null when the bucket is not
 * configured (endpoint, bucket and both credentials are required, as the
 * env schema requires them when STORAGE_DRIVER is s3). Credentials are passed
 * to Bun's client only, never stored.
 */
export function createObjectStorage(
  config: StorageConfig | null | undefined,
): ObjectStorage | null {
  if (!config?.endpoint || !config.bucket || !config.accessKeyId || !config.secretAccessKey) {
    return null;
  }
  const client = new Bun.S3Client({
    endpoint: config.endpoint,
    region: config.region ?? 'auto',
    bucket: config.bucket,
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
  });
  return s3ObjectStorage(client);
}
