// Nullable-key ordering shared by the fleet _order ports.
// PostgreSQL sorts NULLs LAST for ASC and FIRST for DESC unless the order
// clause overrides it; Odoo's _order does not (odoo/orm/models.py:4741-4782).

/** Python/JS string comparison in code-unit order. */
export function compareStrings(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

/** Reverse a comparison, keeping ties equal. */
export function descending<T>(
  compare: (left: T, right: T) => number,
): (left: T, right: T) => number {
  return (left, right) => compare(right, left);
}

/** A nullable key sorted like PostgreSQL ASC (NULL last), then `compare`. */
export function compareNullsLast<T>(
  left: T | null,
  right: T | null,
  compare: (left: T, right: T) => number,
): number {
  if (left === null || right === null) {
    return left === right ? 0 : left === null ? 1 : -1;
  }
  return compare(left, right);
}

/** A nullable key sorted like PostgreSQL DESC (NULL first), then `compare`. */
export function compareNullsFirst<T>(
  left: T | null,
  right: T | null,
  compare: (left: T, right: T) => number,
): number {
  if (left === null || right === null) {
    return left === right ? 0 : left === null ? -1 : 1;
  }
  return compare(left, right);
}
