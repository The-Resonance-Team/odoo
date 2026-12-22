import { describe, expect, test } from 'bun:test';

import {
  RS_ACCOUNTS,
  RS_TAX_GROUPS,
  RS_TAX_REPORT,
  RS_TAXES,
  RsBundleError,
  assertRsBundle,
  rsBundleProblems,
} from '@odoo/addon-l10n-rs';

describe('RS bundle cross-reference verification', () => {
  test('the shipped bundle has no problem', () => {
    expect(rsBundleProblems()).toEqual([]);
    expect(() => assertRsBundle()).not.toThrow();
  });

  test('a template default whose account disappeared is reported', () => {
    const problems = rsBundleProblems({
      accounts: RS_ACCOUNTS.filter((row) => row.xmlid !== 'rs_501'),
    });
    expect(problems.map((p) => p.code)).toContain('unknown_template_default_target');
    expect(problems.find((p) => p.code === 'unknown_template_default_target')?.detail).toContain(
      'rs_501',
    );
  });

  test('a tax with an unknown group, position or original tax is reported', () => {
    const broken = RS_TAXES.map((tax) =>
      tax.xmlid === 'rs_sale_vat_20'
        ? {
            ...tax,
            taxGroupXmlid: 'missing_group',
            fiscalPositionXmlids: ['missing_position'],
            originalTaxXmlids: ['missing_tax'],
          }
        : tax,
    );
    const codes = rsBundleProblems({ taxes: broken }).map((p) => p.code);
    expect(codes).toContain('unknown_tax_group');
    expect(codes).toContain('unknown_fiscal_position');
    expect(codes).toContain('unknown_tax');
  });

  test('a fiscal position mapping to a missing account is reported', () => {
    const problems = rsBundleProblems({
      fiscalPositions: [
        {
          xmlid: 'fiscal_position_template_foreign',
          sequence: 2,
          name: { en_US: 'Foreign Customer' },
          autoApply: true,
          countryCode: null,
          accountMappings: [{ sourceAccountXmlid: 'rs_604', destinationAccountXmlid: 'missing' }],
        },
      ],
    });
    expect(problems.some((p) => p.code === 'unknown_account' && p.detail.includes('missing'))).toBe(
      true,
    );
  });

  test('a report reading a tag no tax defines is reported', () => {
    const broken = {
      ...RS_TAX_REPORT,
      lines: RS_TAX_REPORT.lines.map((line) =>
        line.code === 'c001'
          ? {
              ...line,
              expressions: line.expressions.map((expression) => ({
                ...expression,
                references: { ...expression.references, tags: ['999'] },
              })),
            }
          : line,
      ),
    };
    expect(rsBundleProblems({ report: broken }).map((p) => p.code)).toContain('missing_tax_tag');
  });

  test('a report aggregating an unknown line code is reported', () => {
    const broken = {
      ...RS_TAX_REPORT,
      lines: RS_TAX_REPORT.lines.map((line) =>
        line.code === 'c110'
          ? {
              ...line,
              expressions: line.expressions.map((expression) => ({
                ...expression,
                references: { ...expression.references, lineCodes: ['c999'] },
              })),
            }
          : line,
      ),
    };
    expect(rsBundleProblems({ report: broken }).map((p) => p.code)).toContain(
      'unknown_report_line',
    );
  });

  test('a report country no tax group declares is reported', () => {
    const groups = RS_TAX_GROUPS.map((row) => ({ ...row, countryCode: null }));
    expect(rsBundleProblems({ taxGroups: groups }).map((p) => p.code)).toContain(
      'inconsistent_country',
    );
  });

  test('assertRsBundle throws the first problem with its code', () => {
    try {
      assertRsBundle({ accounts: RS_ACCOUNTS.filter((row) => row.xmlid !== 'rs_501') });
      throw new Error('expected assertRsBundle to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(RsBundleError);
      expect((error as RsBundleError).code).toBe('unknown_template_default_target');
    }
  });
});
