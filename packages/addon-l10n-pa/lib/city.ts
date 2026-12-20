// Pure constraint behavior of Odoo 20 l10n_pa's city models.
// Sources: odoo-old/addons/l10n_pa/models/res_city.py:9-14 and
// odoo-old/addons/l10n_pa/models/res_city_corregimiento.py:11-30.
//
// Odoo enforces these as PostgreSQL unique constraints. This module decides the
// same rules over plain rows; it performs no ORM or database work, and the city
// and corregimiento master data itself is not ported.

/** A res.city row with its DGI code (nullable, as the Odoo field). */
export interface PaCityCodeRow {
  readonly cityId: string;
  readonly code: string | null;
}

/** A l10n_pa.res.city.corregimiento row. */
export interface PaCorregimientoCodeRow {
  readonly cityId: string;
  readonly name: string;
  readonly code: string;
}

/** Odoo's constraint names and messages, verbatim. */
export const PA_CONSTRAINT_MESSAGES = {
  cityCodeUnique: 'The DGI code of the district must be unique!',
  corregimientoNameCityUnique: 'The name of the corregimiento must be unique by district!',
  corregimientoCodeUnique: 'The DGI code of the corregimiento must be unique!',
} as const;

/** One violated constraint with the duplicated values. */
export interface PaConstraintViolation {
  readonly constraint: keyof typeof PA_CONSTRAINT_MESSAGES;
  readonly message: string;
  /** The duplicated key first, then the rows involved, as `city:code` text. */
  readonly values: readonly string[];
}

function duplicatedBy<T>(
  rows: readonly T[],
  key: (row: T) => string | null,
  describe: (row: T) => string,
): Map<string, string[]> {
  const seen = new Map<string, string[]>();
  for (const row of rows) {
    const value = key(row);
    if (value === null) continue; // a NULL unique column never collides in PostgreSQL
    const list = seen.get(value);
    if (list === undefined) seen.set(value, [describe(row)]);
    else list.push(describe(row));
  }
  return new Map([...seen].filter(([, list]) => list.length > 1));
}

/**
 * Checks the two res.city rules (res_city.py:11-14): `l10n_pa_code` is unique
 * across districts.
 */
export function validatePaCities(
  cities: readonly PaCityCodeRow[],
): readonly PaConstraintViolation[] {
  const violations: PaConstraintViolation[] = [];
  for (const [code, rows] of duplicatedBy(
    cities,
    (row) => row.code,
    (row) => `${row.cityId}:${row.code ?? ''}`,
  )) {
    violations.push({
      constraint: 'cityCodeUnique',
      message: PA_CONSTRAINT_MESSAGES.cityCodeUnique,
      values: [code, ...rows],
    });
  }
  return violations;
}

/**
 * Checks the two corregimiento rules (res_city_corregimiento.py:23-30): the
 * name is unique within a district and the DGI code is unique overall.
 */
export function validatePaCorregimientos(
  rows: readonly PaCorregimientoCodeRow[],
): readonly PaConstraintViolation[] {
  const violations: PaConstraintViolation[] = [];
  for (const [key, involved] of duplicatedBy(
    rows,
    (row) => `${row.cityId}\u0000${row.name}`,
    (row) => `${row.cityId}:${row.name}`,
  )) {
    const [cityId, name] = key.split('\u0000');
    violations.push({
      constraint: 'corregimientoNameCityUnique',
      message: PA_CONSTRAINT_MESSAGES.corregimientoNameCityUnique,
      values: [`${cityId}:${name}`, ...involved],
    });
  }
  for (const [code, involved] of duplicatedBy(
    rows,
    (row) => row.code,
    (row) => `${row.cityId}:${row.name}:${row.code}`,
  )) {
    violations.push({
      constraint: 'corregimientoCodeUnique',
      message: PA_CONSTRAINT_MESSAGES.corregimientoCodeUnique,
      values: [code, ...involved],
    });
  }
  return violations;
}
