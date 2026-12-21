import { describe, expect, test } from 'bun:test';

import {
  MK_ACCOUNTS,
  MK_CODE_DIGITS,
  MK_TAX_GROUPS,
  MkDataError,
  mkAccountCode,
  mkChartTemplateDefaults,
  type MkTemplateDefaultValue,
} from '../index';

// Odoo 20 source: odoo-old/addons/l10n_mk/models/template_mk.py:9-22.
// Code padding: odoo-old/addons/account/models/chart_template.py:462, :548-553.

const account = (xmlid: string): MkTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const country = (xmlid: string): MkTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): MkDataError => {
  try {
    run();
  } catch (error) {
    return error as MkDataError;
  }
  throw new Error('expected the mapping to throw');
};

describe('mkChartTemplateDefaults (l10n_mk template_mk.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(mkChartTemplateDefaults()).toEqual({
      codeDigits: '6',
      company: {
        // _get_mk_template_data, template_mk.py:9-12
        // _get_mk_res_company, template_mk.py:14-22
        accountFiscalCountryId: country('base.mk'),
        incomeAccountId: account('l10n_mk_account_730'),
        expenseAccountId: account('l10n_mk_account_701'),
        receivableAccountId: account('l10n_mk_account_120'),
        payableAccountId: account('l10n_mk_account_220'),
      },
    });
  });

  test('every xmlid target is a record of the MK bundle', () => {
    const defaults = mkChartTemplateDefaults();
    const accountXmlids = new Set(MK_ACCOUNTS.map((row) => row.xmlid));
    const countryXmlids = new Set(
      MK_TAX_GROUPS.map((row) => `base.${row.countryCode?.toLowerCase()}`),
    );
    for (const value of Object.values(defaults.company)) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const without730 = MK_ACCOUNTS.filter((row) => row.xmlid !== 'l10n_mk_account_730');
    const error = thrown(() => mkChartTemplateDefaults(without730));
    expect(error).toBeInstanceOf(MkDataError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.incomeAccountId');
    expect(error.message).toContain('account.account l10n_mk_account_730');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => mkChartTemplateDefaults(MK_ACCOUNTS, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.mk');
  });
});

describe('mkAccountCode (code_digits padding)', () => {
  test('MK pads to 6 characters on the right, as Odoo does', () => {
    expect(MK_CODE_DIGITS).toBe('6');
    expect(mkAccountCode('000')).toBe('000000');
    expect(mkAccountCode('120')).toBe('120000');
    expect(mkAccountCode('999')).toBe('999000');
    expect(mkAccountCode('123456')).toBe('123456');
    expect(mkAccountCode('1234567')).toBe('1234567');
  });

  test('honours another template width', () => {
    expect(mkAccountCode('120', '3')).toBe('120');
    expect(mkAccountCode('12', '3')).toBe('120');
  });
});
