import { describe, expect, test } from 'bun:test';

import { KUNA_ACCOUNTS, kunaTemplateAccountClosure } from '@odoo/addon-l10n-hr-kuna';

describe('kunaTemplateAccountClosure', () => {
  test('is the 23-account union of tax repartition and template-default accounts', () => {
    expect(kunaTemplateAccountClosure().map((account) => account.code)).toEqual([
      '1050',
      '1200',
      '1213',
      '14000',
      '14002',
      '14003',
      '14013',
      '14020',
      '14023',
      '14030',
      '14033',
      '1408',
      '1409',
      '2200',
      '24000',
      '24003',
      '24010',
      '24013',
      '24030',
      '24033',
      '4199',
      '4754',
      '7500',
    ]);
  });

  test('keeps the account CSV order and never duplicates a row', () => {
    const closure = kunaTemplateAccountClosure();
    const xmlids = closure.map((account) => account.xmlid);
    expect(new Set(xmlids).size).toBe(xmlids.length);
    const positions = xmlids.map((xmlid) =>
      KUNA_ACCOUNTS.findIndex((account) => account.xmlid === xmlid),
    );
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });
});
