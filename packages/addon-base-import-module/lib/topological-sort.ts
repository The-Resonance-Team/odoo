/**
 * Port of `odoo.tools.misc.topological_sort`
 * (odoo/tools/misc.py:344-374).
 *
 * Returns the keys of `elems` so that every dependency appears before the
 * element that needs it. Dependencies that are not keys are visited but not
 * returned. A dependency cycle terminates (a node is visited once) instead of
 * looping; Odoo relies on the same `visited` guard.
 */
export function topologicalSort<T>(elems: ReadonlyMap<T, Iterable<T>>): T[] {
  const result: T[] = [];
  const visited = new Set<T>();

  const visit = (node: T): void => {
    if (visited.has(node)) {
      return;
    }
    visited.add(node);
    if (elems.has(node)) {
      for (const dependency of elems.get(node) as Iterable<T>) {
        visit(dependency);
      }
      result.push(node);
    }
  };

  for (const element of elems.keys()) {
    visit(element);
  }
  return result;
}
