import { describe, expect, test } from 'bun:test';

import { mzReportTagNames, mzTaxTagNames, mzUnmatchedTaxTags } from '@odoo/addon-l10n-mz';

describe('tax tag cross-reference (l10n_mz)', () => {
  test('the tax CSV references tags 1-8', () => {
    expect(mzTaxTagNames()).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
  });

  test('the report creates tags 1-10', () => {
    expect(mzReportTagNames()).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
  });

  test('no tax tag is missing from the report; 9 and 10 are report-only', () => {
    expect(mzUnmatchedTaxTags()).toEqual({
      unusedTaxTags: ['9', '10'],
      missingTaxTags: [],
    });
  });
});
