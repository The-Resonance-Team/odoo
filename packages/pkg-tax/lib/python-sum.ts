// CPython 3.12+ `sum()` of floats from its default start, the int 0 (Python/bltinmodule.c,
// builtin_sum_impl). Odoo 20 requires Python >= 3.12 (odoo/release.py:39, MIN_PY_VERSION), and from
// 3.12 `sum()` of floats is compensated (Neumaier), so it can differ from adding left to right in the
// last bit. Every `sum(...)` of the ported Odoo code goes through this function.
export function pythonSum(values: Iterable<number>): number {
  const iterator = values[Symbol.iterator]();
  const first = iterator.next();
  // An empty sum is the int 0.
  if (first.done) return 0;
  // `0 + x`: the int start is added once, which turns -0 into +0.
  let total = 0 + first.value;
  let compensation = 0.0;
  for (let next = iterator.next(); !next.done; next = iterator.next()) {
    const x = next.value;
    const t = total + x;
    if (Math.abs(total) >= Math.abs(x)) compensation += total - t + x;
    else compensation += x - t + total;
    total = t;
  }
  // CPython skips a zero or non-finite compensation (keeps the sign, and inf does not become NaN).
  if (compensation !== 0 && Number.isFinite(compensation)) total += compensation;
  return total;
}
