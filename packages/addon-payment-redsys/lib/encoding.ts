// The Ds_MerchantParameters codec the addon repeats in its provider and
// controller (payment_provider.py:99-100, controllers/main.py:27,49).

/** `json.loads(base64.b64decode(encoded).decode())` as a plain object. */
export function decodeMerchantParameters(encoded: string): Record<string, unknown> {
  const decoded = Buffer.from(encoded, 'base64').toString('utf8');
  return JSON.parse(decoded) as Record<string, unknown>;
}

/**
 * `base64.b64encode(json.dumps(parameters).encode())`
 * (payment_transaction.py:90-92). JSON.stringify uses compact separators where
 * Python's json.dumps uses ", " and ": "; the signature covers the encoded
 * string, so the payload stays self-consistent either way.
 */
export function encodeMerchantParameters(parameters: unknown): string {
  return Buffer.from(JSON.stringify(parameters), 'utf8').toString('base64');
}
