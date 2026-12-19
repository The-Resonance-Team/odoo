// Minimal DER reader used to read X.509 names and extensions.
// Odoo delegates this parsing to `cryptography`
// (odoo-old/addons/certificate/models/certificate.py:316-336). The rewrite has
// no ASN.1 dependency, so this module reads only the nodes those helpers need.

/** One DER node. */
export interface DerNode {
  /** DER tag byte: class, constructed bit and tag number. */
  readonly tag: number;
  /** Content octets. */
  readonly value: Uint8Array;
  /** Child nodes for a constructed node. */
  readonly children: readonly DerNode[];
  /** Full encoding (header and content). */
  readonly bytes: Uint8Array;
}

function readLength(bytes: Uint8Array, offset: number): { length: number; next: number } {
  const first = bytes[offset];
  if (first === undefined) {
    throw new Error('Truncated DER length');
  }
  if (first < 0x80) {
    return { length: first, next: offset + 1 };
  }
  const count = first & 0x7f;
  if (count === 0) {
    throw new Error('Indefinite DER length is not supported');
  }
  let length = 0;
  for (let index = 0; index < count; index += 1) {
    const byte = bytes[offset + 1 + index];
    if (byte === undefined) {
      throw new Error('Truncated DER length');
    }
    length = length * 256 + byte;
  }
  return { length, next: offset + 1 + count };
}

/**
 * Read one DER value starting at `offset`.
 *
 * @throws Error when the encoding is truncated or uses an unsupported form.
 */
export function readDerNode(bytes: Uint8Array, offset = 0): { node: DerNode; next: number } {
  const start = offset;
  const tag = bytes[offset];
  if (tag === undefined) {
    throw new Error('Truncated DER tag');
  }
  let cursor = offset + 1;
  if ((tag & 0x1f) === 0x1f) {
    // High tag number form.
    while (bytes[cursor] !== undefined && (bytes[cursor] & 0x80) !== 0) {
      cursor += 1;
    }
    cursor += 1;
  }
  const { length, next } = readLength(bytes, cursor);
  const end = next + length;
  if (end > bytes.length) {
    throw new Error('Truncated DER value');
  }
  const value = bytes.subarray(next, end);
  const children: DerNode[] = [];
  if ((tag & 0x20) !== 0) {
    let childOffset = 0;
    while (childOffset < value.length) {
      const child = readDerNode(value, childOffset);
      children.push(child.node);
      childOffset = child.next;
    }
  }
  return {
    node: { tag, value, children, bytes: bytes.subarray(start, end) },
    next: end,
  };
}

/** Whether two byte sequences are equal. */
export function equalBytes(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) {
    return false;
  }
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) {
      return false;
    }
  }
  return true;
}
