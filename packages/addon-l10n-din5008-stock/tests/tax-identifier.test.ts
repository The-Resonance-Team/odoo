import { describe, expect, test } from 'bun:test';

import { DEFAULT_VAT_LABEL, taxIdentifierLine } from '../index';

describe('VAT identifier line', () => {
  test('a VAT with both labels renders the company label', () => {
    expect(taxIdentifierLine('DE123456789', 'USt-IdNr.', 'USt-IdNr.')).toEqual({
      label: 'USt-IdNr.',
      value: 'DE123456789',
    });
  });

  test('the condition label is the partner company one', () => {
    // t-if reads the partner company, so a missing partner label falls back to
    // Tax ID even when the report company has a label.
    expect(taxIdentifierLine('DE123', null, 'USt-IdNr.')?.label).toBe(DEFAULT_VAT_LABEL);
  });

  test('the rendered label is the report company one, empty when unset', () => {
    // t-out reads the report company, so a set partner label with no company
    // label renders an empty label, not Tax ID.
    expect(taxIdentifierLine('DE123', 'USt-IdNr.', null)?.label).toBe('');
  });

  test('no VAT renders nothing', () => {
    expect(taxIdentifierLine(null, 'USt-IdNr.', 'USt-IdNr.')).toBeNull();
    expect(taxIdentifierLine('', 'USt-IdNr.', 'USt-IdNr.')).toBeNull();
    expect(taxIdentifierLine(undefined, null, null)).toBeNull();
  });

  test('the default label is the Odoo source string', () => {
    expect(DEFAULT_VAT_LABEL).toBe('Tax ID');
  });
});
