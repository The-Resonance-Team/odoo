// Route/auth decisions for IoT controller endpoints.
// Source: odoo-old/addons/iot_drivers/tools/route.py (pinned 67611077d3ee):
// - protect :49-86 (dual hmac auth)

import { createHmac, timingSafeEqual } from 'node:crypto';

export interface ProtectInput {
  readonly dbUuid?: string | null;
  readonly enterpriseCode?: string | null;
  readonly incomingDbUuid?: string | null;
  readonly incomingEnterpriseCode?: string | null;
  readonly token?: string | null;
  readonly hmacKey?: string | null;
}

function hmacSha256(key: string, message: string): string {
  return createHmac('sha256', key).update(message).digest('hex');
}

function safeEqualHex(a: string, b: string): boolean {
  const aa = Buffer.from(a);
  const bb = Buffer.from(b);
  if (aa.length !== bb.length) return false;
  return timingSafeEqual(aa, bb);
}

/**
 * Evaluate the dual-auth decision used by route.protect.
 * Mirrors route.protect: prefer HMAC-signed db_uuid/enterprise_code; fall back
 * to token equality when HMAC headers are absent. The HTTP exception raising is
 * the caller's responsibility.
 */
export function isProtectedRequestAuthorized(input: ProtectInput): boolean {
  const dbUuid = input.dbUuid ?? '';
  const enterpriseCode = input.enterpriseCode ?? '';
  const incomingDbUuid = input.incomingDbUuid ?? '';
  const incomingEnterpriseCode = input.incomingEnterpriseCode ?? '';

  if (dbUuid && enterpriseCode && incomingDbUuid && incomingEnterpriseCode) {
    const key = input.hmacKey ?? dbUuid;
    const expectedDb = hmacSha256(key, dbUuid);
    const expectedEnterprise = hmacSha256(key, enterpriseCode);
    return (
      safeEqualHex(expectedDb, incomingDbUuid) &&
      safeEqualHex(expectedEnterprise, incomingEnterpriseCode)
    );
  }

  const token = input.token ?? '';
  return Boolean(token && dbUuid && token === dbUuid);
}
