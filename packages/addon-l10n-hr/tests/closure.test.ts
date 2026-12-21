import { describe, expect, test } from 'bun:test';

import { HR_ACCOUNTS, hrTemplateAccountClosure } from '@odoo/addon-l10n-hr';

describe('hrTemplateAccountClosure', () => {
  test('is the 31-account union of tax repartition and template-default accounts', () => {
    expect(hrTemplateAccountClosure().map((account) => account.code)).toEqual([
      '120000',
      '120100',
      '140000',
      '140100',
      '140200',
      '140210',
      '140220',
      '140300',
      '140310',
      '140320',
      '140400',
      '140410',
      '140420',
      '140500',
      '220000',
      '240000',
      '240100',
      '240200',
      '240210',
      '240220',
      '240300',
      '240310',
      '240320',
      '240400',
      '240410',
      '240420',
      '240500',
      '400000',
      '475000',
      '750000',
      '772000',
    ]);
  });

  test('keeps the account CSV order and never duplicates a row', () => {
    const closure = hrTemplateAccountClosure();
    const xmlids = closure.map((account) => account.xmlid);
    expect(new Set(xmlids).size).toBe(xmlids.length);
    const positions = xmlids.map((xmlid) =>
      HR_ACCOUNTS.findIndex((account) => account.xmlid === xmlid),
    );
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });
});
