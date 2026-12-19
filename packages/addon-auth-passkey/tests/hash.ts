import { createHash } from 'node:crypto';

/** SHA-256 through the runtime, for the caller-supplied hash hook. */
export function sha256(data: Uint8Array): Uint8Array {
  return new Uint8Array(createHash('sha256').update(data).digest());
}
