import { describe, expect, test } from 'bun:test';

import { splitTable } from '../index';
import { parseXml, serializeXml, stripWhitespace } from './fixtures/xml';

// Odoo 20 source: odoo-old/addons/base_report_wkhtmltox/models/ir_actions_report.py
//   _split_table :27-45
// Odoo test: odoo-old/odoo/addons/base/tests/test_split_table.py
// Fixtures: odoo-old/odoo/addons/base/tests/split_table/*.xml (copied verbatim).

const CASES = [
  {
    description: "Table's len is equal to max_rows and should not be split",
    actual: 'simple',
    expected: 'simple',
    maxRows: 3,
  },
  {
    description: "Table's len is greater to max_rows and should not be split",
    actual: 'simple',
    expected: 'simple',
    maxRows: 4,
  },
  {
    description: 'max_rows is 1 and every table should be split',
    actual: 'simple',
    expected: 'simple.split1',
    maxRows: 1,
  },
  {
    description: 'max_row is 2 and the table should be split',
    actual: 'simple',
    expected: 'simple.split2',
    maxRows: 2,
  },
  {
    description: 'Nested tables should be split',
    actual: 'nested',
    expected: 'nested.split2',
    maxRows: 2,
  },
  {
    description: 'Nested tables at the start should be split',
    actual: 'first_nested',
    expected: 'first_nested.split2',
    maxRows: 2,
  },
  {
    description: 'Attributes should be copied',
    actual: 'copy_attributes',
    expected: 'copy_attributes.split1',
    maxRows: 1,
  },
];

async function fixture(name: string): Promise<string> {
  return Bun.file(`${import.meta.dir}/fixtures/split_table/${name}.xml`).text();
}

describe('splitTable', () => {
  for (const { description, actual, expected, maxRows } of CASES) {
    test(description, async () => {
      const tree = parseXml(await fixture(actual));
      splitTable(tree, maxRows);
      expect(stripWhitespace(serializeXml(tree))).toBe(stripWhitespace(await fixture(expected)));
    });
  }

  test('the row limit must be positive', () => {
    expect(() => splitTable(parseXml('<root><table><tr/></table></root>'), 0)).toThrow(RangeError);
  });

  test('a root table that needs splitting has nowhere to put its siblings', () => {
    expect(() => splitTable(parseXml('<table><tr/><tr/></table>'), 1)).toThrow(Error);
  });
});
