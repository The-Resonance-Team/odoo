import { Policy } from '@nestjs/authorization';
import { canManageSettings, type AccessDecision, type Principal } from '@odoo/pkg-access';

/**
 * Route-level capability policy for the tax-rate-version split (ADR 0016).
 *
 * The authenticated user is expected to be a Principal (userId, companyIds,
 * capabilities) as ADR 0016 defines it: the authentication layer supplies it
 * and pkg-access validates the shape at runtime, denying anything else. Both
 * actions are accounting configuration changes on tax rates, so both use the
 * existing `accounting.manageSettings` capability; no new capability is
 * introduced. Preview writes nothing but reveals the exact stored tax
 * configuration and is the first half of the same confirmed workflow, so it
 * is gated exactly like confirmation.
 *
 * This policy decides only the capability and the company named in the
 * request. The service keeps the record-level check that the loaded tax row
 * belongs to that company.
 */
@Policy()
export class TaxRateVersionPolicy {
  preview(user: Principal | null, companyId: unknown): boolean {
    return allows(canManageSettings, user, companyId);
  }

  confirm(user: Principal | null, companyId: unknown): boolean {
    return allows(canManageSettings, user, companyId);
  }
}

function allows(
  decide: (principal: Principal, companyId: bigint | null | undefined) => AccessDecision,
  user: Principal | null,
  companyId: unknown,
): boolean {
  if (user === null) return false;
  return decide(user, toCompanyId(companyId)).allowed;
}

/**
 * `@Can()` argument resolvers run in the guard, before pipes, so the body is
 * unvalidated JSON. Only a positive id that is exactly representable is
 * accepted; anything else becomes undefined and pkg-access denies it as
 * missing_company (fail closed, 403) instead of guessing.
 */
function toCompanyId(value: unknown): bigint | undefined {
  if (typeof value === 'bigint') return value > 0n ? value : undefined;
  if (typeof value === 'number') {
    return Number.isSafeInteger(value) && value > 0 ? BigInt(value) : undefined;
  }
  if (typeof value === 'string' && /^[1-9][0-9]*$/.test(value)) return BigInt(value);
  return undefined;
}
