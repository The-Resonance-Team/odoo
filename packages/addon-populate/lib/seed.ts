// Pure port of populate seed derivation.
// Source: odoo-old/addons/populate/utils/seed.py (pinned 67611077d3ee).
// Odoo uses SHA-256 over "<base_seed>:<index>", takes the first 4 bytes as a
// big-endian integer, then masks to a signed 32-bit positive value (31 bits).

const MASK_INT32 = 0x7fffffff;

/**
 * Deterministically derive a new 32-bit (signed) seed from a base seed and index.
 * Mirrors `derive_seed_from` (seed.py:5-21).
 */
export function deriveSeedFrom(baseSeed: number, index: number): number {
  const source = `${baseSeed}:${index}`;
  const digest = new Bun.CryptoHasher('sha256').update(source).digest();
  const word = ((digest[0] << 24) | (digest[1] << 16) | (digest[2] << 8) | digest[3]) >>> 0;
  return word & MASK_INT32;
}

export { MASK_INT32 };
