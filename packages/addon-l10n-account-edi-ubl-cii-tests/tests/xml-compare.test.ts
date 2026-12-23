import { describe, expect, test } from 'bun:test';
import { readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

import { compareXmlTrees, parseXml } from '../index';
import { readFixture } from './fixture';

const FIXTURES = join(import.meta.dir, 'fixtures');

function fixtureFiles(directory: string = FIXTURES): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      return fixtureFiles(path);
    }
    return entry.name.endsWith('.xml') ? [path] : [];
  });
}

describe('compareXmlTrees', () => {
  test('every Odoo fixture equals itself', () => {
    for (const path of fixtureFiles()) {
      const tree = parseXml(readFixture(relative(FIXTURES, path)));
      expect(compareXmlTrees(tree, tree)).toEqual([]);
    }
  });

  test('text is compared stripped', () => {
    const actual = parseXml('<a> x </a>');
    const expected = parseXml('<a>x</a>');
    expect(compareXmlTrees(actual, expected)).toEqual([]);
  });

  test('a ___ignore___ text skips the whole node', () => {
    const actual = parseXml('<a><b>1</b></a>');
    const expected = parseXml('<a><b>___ignore___</b></a>');
    expect(compareXmlTrees(actual, expected)).toEqual([]);
  });

  test('a ___ignore___ attribute accepts any value', () => {
    const actual = parseXml('<a><b mimeCode="application/pdf"/></a>');
    const expected = parseXml('<a><b mimeCode="___ignore___"/></a>');
    expect(compareXmlTrees(actual, expected)).toEqual([]);
  });

  test('reports tag, attribute, text and children differences with their path', () => {
    const actual = parseXml('<a><b x="1">text<c/></b></a>');
    const expected = parseXml('<a><b x="2">other<c/><d/></b></a>');
    const mismatches = compareXmlTrees(actual, expected);
    expect(mismatches.map((mismatch) => mismatch.path)).toEqual(['/a/b', '/a/b', '/a/b']);
    expect(mismatches[0]?.message).toContain('attributes');
    expect(mismatches[1]?.message).toContain('text');
    expect(mismatches[2]?.message).toContain('children');
  });
});
