// Pure port of Python difflib's SequenceMatcher and get_grouped_opcodes.
// Source: odoo-old/addons/html_editor/models/diff_utils.py:247-298 uses
// SequenceMatcher(None, a, b, False).get_grouped_opcodes(0).

export type OperationTag = 'equal' | 'insert' | 'delete' | 'replace';
export type Opcode = [OperationTag, number, number, number, number];

function b2jMap(lines: readonly string[]): Map<string, number[]> {
  const map = new Map<string, number[]>();
  lines.forEach((line, index) => {
    const positions = map.get(line);
    if (positions) {
      positions.push(index);
    } else {
      map.set(line, [index]);
    }
  });
  return map;
}

function findLongestMatch(
  a: readonly string[],
  b: readonly string[],
  b2j: Map<string, number[]>,
  alo: number,
  ahi: number,
  blo: number,
  bhi: number,
): [number, number, number] {
  let besti = alo;
  let bestj = blo;
  let bestsize = 0;
  let j2len = new Map<number, number>();
  for (let i = alo; i < ahi; i += 1) {
    const newj2len = new Map<number, number>();
    for (const j of b2j.get(a[i]) ?? []) {
      if (j < blo) {
        continue;
      }
      if (j >= bhi) {
        break;
      }
      const k = (j2len.get(j - 1) ?? 0) + 1;
      newj2len.set(j, k);
      if (k > bestsize) {
        besti = i - k + 1;
        bestj = j - k + 1;
        bestsize = k;
      }
    }
    j2len = newj2len;
  }
  return [besti, bestj, bestsize];
}

function matchingBlocks(a: readonly string[], b: readonly string[]): [number, number, number][] {
  const b2j = b2jMap(b);
  const queue: [number, number, number, number][] = [[0, a.length, 0, b.length]];
  const blocks: [number, number, number][] = [];
  while (queue.length) {
    const [alo, ahi, blo, bhi] = queue.pop() as [number, number, number, number];
    const [i, j, k] = findLongestMatch(a, b, b2j, alo, ahi, blo, bhi);
    if (k) {
      blocks.push([i, j, k]);
      if (alo < i && blo < j) {
        queue.push([alo, i, blo, j]);
      }
      if (i + k < ahi && j + k < bhi) {
        queue.push([i + k, ahi, j + k, bhi]);
      }
    }
  }
  blocks.sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2]);
  const nonAdjacent: [number, number, number][] = [];
  let [i1, j1, k1] = [0, 0, 0];
  for (const [i2, j2, k2] of blocks) {
    if (i1 + k1 === i2 && j1 + k1 === j2) {
      k1 += k2;
    } else {
      if (k1) {
        nonAdjacent.push([i1, j1, k1]);
      }
      [i1, j1, k1] = [i2, j2, k2];
    }
  }
  if (k1) {
    nonAdjacent.push([i1, j1, k1]);
  }
  nonAdjacent.push([a.length, b.length, 0]);
  return nonAdjacent;
}

export function getOpcodes(a: readonly string[], b: readonly string[]): Opcode[] {
  let i = 0;
  let j = 0;
  const answer: Opcode[] = [];
  for (const [ai, bj, size] of matchingBlocks(a, b)) {
    let tag: OperationTag | '' = '';
    if (i < ai && j < bj) {
      tag = 'replace';
    } else if (i < ai) {
      tag = 'delete';
    } else if (j < bj) {
      tag = 'insert';
    }
    if (tag) {
      answer.push([tag, i, ai, j, bj]);
    }
    i = ai + size;
    j = bj + size;
    if (size) {
      answer.push(['equal', ai, i, bj, j]);
    }
  }
  return answer;
}

export function getGroupedOpcodes(codes: readonly Opcode[], n = 3): Opcode[][] {
  const ops: Opcode[] = codes.length
    ? codes.map((code) => [...code] as Opcode)
    : [['equal', 0, 1, 0, 1]];
  if (ops[0][0] === 'equal') {
    const [tag, i1, i2, j1, j2] = ops[0];
    ops[0] = [tag, Math.max(i1, i2 - n), i2, Math.max(j1, j2 - n), j2];
  }
  if (ops[ops.length - 1][0] === 'equal') {
    const [tag, i1, i2, j1, j2] = ops[ops.length - 1];
    ops[ops.length - 1] = [tag, i1, Math.min(i2, i1 + n), j1, Math.min(j2, j1 + n)];
  }
  const groups: Opcode[][] = [];
  let group: Opcode[] = [];
  const nn = n + n;
  for (let [tag, i1, i2, j1, j2] of ops) {
    if (tag === 'equal' && i2 - i1 > nn) {
      group.push([tag, i1, Math.min(i2, i1 + n), j1, Math.min(j2, j1 + n)]);
      groups.push(group);
      group = [];
      i1 = Math.max(i1, i2 - n);
      j1 = Math.max(j1, j2 - n);
    }
    group.push([tag, i1, i2, j1, j2]);
  }
  if (group.length && !(group.length === 1 && group[0][0] === 'equal')) {
    groups.push(group);
  }
  return groups;
}
