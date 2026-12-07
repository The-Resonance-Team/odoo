import { isRecord, errorMessage } from './tax-rate-version.decimal';
import { TaxRateVersionSplitError } from './tax-rate-version.errors';

const CONSTRAINT_SQLSTATES: ReadonlySet<string> = new Set([
  '22000',
  '23503',
  '23505',
  '23514',
  '23P01',
]);

function sqlStateOf(error: unknown): string | null {
  let current: unknown = error;
  for (let depth = 0; depth < 6 && isRecord(current); depth += 1) {
    const candidates: unknown[] = [
      current.code,
      isRecord(current.meta) ? current.meta.code : undefined,
      current.sqlState,
      current.sqlstate,
    ];
    for (const candidate of candidates) {
      if (typeof candidate === 'string' && /^[0-9A-Z]{5}$/.test(candidate)) return candidate;
    }
    current = current.cause ?? current.parent ?? null;
  }
  return null;
}

/** Maps driver/Prisma failures (including constraint races) without hiding the SQLSTATE. */
export function mapDatabaseError(error: unknown): TaxRateVersionSplitError {
  const sqlState = sqlStateOf(error);
  if (sqlState !== null && CONSTRAINT_SQLSTATES.has(sqlState)) {
    return new TaxRateVersionSplitError(
      'constraint_violation',
      `database constraint violation (SQLSTATE ${sqlState}): ${errorMessage(error)}`,
      error,
    );
  }
  return new TaxRateVersionSplitError(
    'database_error',
    `database operation failed${sqlState === null ? '' : ` (SQLSTATE ${sqlState})`}: ${errorMessage(error)}`,
    error,
  );
}
