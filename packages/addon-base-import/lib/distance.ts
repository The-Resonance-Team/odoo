// Port of the part of Python's difflib.SequenceMatcher used by the import
// mapping suggestion (`_get_distance`).

interface Match {
  a: number;
  b: number;
  size: number;
}

/**
 * A faithful port of `difflib.SequenceMatcher(None, a, b).ratio()` for an
 * isjunk of None and autojunk enabled. Strings are compared as code points,
 * like Python strings, so astral characters count as one element.
 *
 * Odoo uses it as `1 - ratio` in base_import.py:984-991.
 */
export function sequenceRatio(a: string, b: string): number {
  const matcher = new SequenceMatcher(Array.from(a), Array.from(b));
  let matches = 0;
  for (const block of matcher.getMatchingBlocks()) matches += block.size;
  const length = matcher.length;
  return length ? (2 * matches) / length : 1;
}

/** Python's `_get_distance`: 0 is an exact match, 1 completely different. */
export function stringDistance(a: string, b: string): number {
  return 1 - sequenceRatio(a, b);
}

class SequenceMatcher {
  private readonly a: string[];
  private readonly b: string[];
  private readonly b2j = new Map<string, number[]>();
  private matchingBlocks: Match[] | undefined;

  constructor(a: string[], b: string[]) {
    this.a = a;
    this.b = b;
    for (let index = 0; index < b.length; index += 1) {
      const element = b[index];
      const positions = this.b2j.get(element);
      if (positions) positions.push(index);
      else this.b2j.set(element, [index]);
    }
    // autojunk: for sequences of 200+ elements, drop elements that appear in
    // more than n//100 + 1 positions (difflib.py:SequenceMatcher.__chain_b).
    if (b.length >= 200) {
      const test = Math.floor(b.length / 100) + 1;
      for (const [element, positions] of this.b2j) {
        if (positions.length > test) this.b2j.delete(element);
      }
    }
  }

  get length(): number {
    return this.a.length + this.b.length;
  }

  getMatchingBlocks(): Match[] {
    if (this.matchingBlocks) return this.matchingBlocks;
    const la = this.a.length;
    const lb = this.b.length;
    const queue: [number, number, number, number][] = [[0, la, 0, lb]];
    const matching: Match[] = [];
    while (queue.length) {
      const [alo, ahi, blo, bhi] = queue.pop()!;
      const match = this.findLongestMatch(alo, ahi, blo, bhi);
      if (match.size) {
        matching.push(match);
        if (alo < match.a && blo < match.b) queue.push([alo, match.a, blo, match.b]);
        if (match.a + match.size < ahi && match.b + match.size < bhi) {
          queue.push([match.a + match.size, ahi, match.b + match.size, bhi]);
        }
      }
    }
    matching.sort((x, y) => x.a - y.a || x.b - y.b || x.size - y.size);
    const nonAdjacent: Match[] = [];
    let i1 = 0;
    let j1 = 0;
    let k1 = 0;
    for (const { a: i2, b: j2, size: k2 } of matching) {
      if (i1 + k1 === i2 && j1 + k1 === j2) {
        k1 += k2;
      } else {
        if (k1) nonAdjacent.push({ a: i1, b: j1, size: k1 });
        i1 = i2;
        j1 = j2;
        k1 = k2;
      }
    }
    if (k1) nonAdjacent.push({ a: i1, b: j1, size: k1 });
    nonAdjacent.push({ a: la, b: lb, size: 0 });
    this.matchingBlocks = nonAdjacent;
    return nonAdjacent;
  }

  private findLongestMatch(alo: number, ahi: number, blo: number, bhi: number): Match {
    const { a, b } = this;
    let besti = alo;
    let bestj = blo;
    let bestsize = 0;
    let j2len = new Map<number, number>();
    for (let i = alo; i < ahi; i += 1) {
      const next = new Map<number, number>();
      for (const j of this.b2j.get(a[i]) ?? []) {
        if (j < blo || j >= bhi) continue;
        const k = (j2len.get(j - 1) ?? 0) + 1;
        next.set(j, k);
        if (k > bestsize) {
          besti = i - k + 1;
          bestj = j - k + 1;
          bestsize = k;
        }
      }
      j2len = next;
    }
    while (besti > alo && bestj > blo && a[besti - 1] === b[bestj - 1]) {
      besti -= 1;
      bestj -= 1;
      bestsize += 1;
    }
    while (
      besti + bestsize < ahi &&
      bestj + bestsize < bhi &&
      a[besti + bestsize] === b[bestj + bestsize]
    ) {
      bestsize += 1;
    }
    return { a: besti, b: bestj, size: bestsize };
  }
}
