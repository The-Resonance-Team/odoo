const ENVELOPE = /^enc:v1:([A-Za-z0-9_-]{1,32}):[A-Za-z0-9_-]{38,}$/;

/**
 * A log-safe label for a secret envelope: keeps the version and key id and
 * hides the sealed bytes. Anything that is not an envelope becomes
 * `[redacted]`, so passing a plaintext by mistake cannot leak it.
 */
export function redactEnvelope(value: unknown): string {
  const match = typeof value === 'string' ? ENVELOPE.exec(value) : null;
  return match === null ? '[redacted]' : `enc:v1:${match[1]}:[redacted]`;
}
