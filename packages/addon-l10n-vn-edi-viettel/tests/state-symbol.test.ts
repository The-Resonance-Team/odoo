import { describe, expect, test } from 'bun:test';

import {
  computeInvoiceState,
  defaultInvoiceSymbol,
  isInvoiceSent,
  planSymbolSync,
  postedInvoiceState,
  showResetToDraft,
  symbolChangeError,
  symbolDisplayName,
  type ExistingSymbol,
  type SymbolCompany,
  type SymbolLookup,
  type SymbolRef,
} from '../index';

// Ported from odoo-old/addons/l10n_vn_edi_viettel/models/account_move.py and
// sinvoice.py (Odoo 20 @ 67611077d3ee), with the symbol sync vectors from
// tests/test_sinvoice.py.

describe('isInvoiceSent (account_move.py:667-671)', () => {
  test('every sent status counts', () => {
    for (const state of ['sent', 'payment_state_to_update', 'adjusted', 'replaced'] as const) {
      expect(isInvoiceSent(state)).toBe(true);
    }
  });

  test('unsent and empty states do not', () => {
    for (const state of ['ready_to_send', false, null] as const) {
      expect(isInvoiceSent(state)).toBe(false);
    }
  });
});

describe('computeInvoiceState (account_move.py:145-156)', () => {
  test('a sent VN invoice moves to payment_state_to_update', () => {
    expect(computeInvoiceState({ countryCode: 'VN', state: 'sent' })).toBe(
      'payment_state_to_update',
    );
  });

  test('a non-VN or unsent invoice keeps its state', () => {
    expect(computeInvoiceState({ countryCode: 'US', state: 'sent' })).toBe('sent');
    expect(computeInvoiceState({ countryCode: 'VN', state: 'ready_to_send' })).toBe(
      'ready_to_send',
    );
    expect(computeInvoiceState({ countryCode: 'VN', state: false })).toBe(false);
  });
});

describe('postedInvoiceState (account_move.py:336-352)', () => {
  test('a VN sale document not yet sent is ready to send', () => {
    expect(postedInvoiceState({ countryCode: 'VN', isSaleDocument: true, isSent: false })).toBe(
      'ready_to_send',
    );
  });

  test('other cases are not tagged', () => {
    expect(
      postedInvoiceState({ countryCode: 'US', isSaleDocument: true, isSent: false }),
    ).toBeNull();
    expect(
      postedInvoiceState({ countryCode: 'VN', isSaleDocument: false, isSent: false }),
    ).toBeNull();
    expect(
      postedInvoiceState({ countryCode: 'VN', isSaleDocument: true, isSent: true }),
    ).toBeNull();
  });
});

describe('showResetToDraft (account_move.py:139-143)', () => {
  test('sent invoices hide the button', () => {
    expect(showResetToDraft(true)).toBe(false);
    expect(showResetToDraft(false)).toBe(true);
  });
});

const journalSymbol: SymbolRef = { id: 1, name: 'K24TUT', templateCode: '1/001' };
const companySymbol: SymbolRef = { id: 2, name: 'C24TUT', templateCode: '1/002' };

describe('defaultInvoiceSymbol (account_move.py:158-165)', () => {
  test('the journal default wins over the company default', () => {
    expect(defaultInvoiceSymbol({ countryCode: 'VN', journalSymbol, companySymbol })).toBe(
      journalSymbol,
    );
  });

  test('the company default is the fallback', () => {
    expect(defaultInvoiceSymbol({ countryCode: 'VN', journalSymbol: null, companySymbol })).toBe(
      companySymbol,
    );
  });

  test('non-VN invoices have no symbol', () => {
    expect(defaultInvoiceSymbol({ countryCode: 'US', journalSymbol, companySymbol })).toBeNull();
  });
});

describe('symbolDisplayName (sinvoice.py:81-85)', () => {
  test('name plus template', () => {
    expect(symbolDisplayName('K24TUT', '1/001')).toBe('K24TUT (1/001)');
  });
});

describe('symbolChangeError (sinvoice.py:58-79)', () => {
  test('an unused symbol may change', () => {
    expect(symbolChangeError({ name: 'K24TUT', sentInvoiceCount: 0 })).toBeNull();
  });

  test('a used symbol may not', () => {
    expect(symbolChangeError({ name: 'K24TUT', sentInvoiceCount: 2 })).toBe(
      'You cannot change the symbol value or template of the symbol K24TUT because it has already been used to send invoices.',
    );
  });
});

const companyA: SymbolCompany = {
  id: 1,
  displayName: 'VN Company A',
  countryCode: 'VN',
  hasVat: true,
};
const companyB: SymbolCompany = {
  id: 2,
  displayName: 'VN Company B',
  countryCode: 'VN',
  hasVat: true,
};
const companyUs: SymbolCompany = {
  id: 3,
  displayName: 'US Company',
  countryCode: 'US',
  hasVat: true,
};

function lookup(...templates: [string, string][]): SymbolLookup {
  return {
    templates: templates.map(([invoiceSeri, templateCode]) => ({ invoiceSeri, templateCode })),
    error: null,
  };
}

function existingSymbol(
  id: number,
  name: string,
  templateCode: string,
  companyId: number,
): ExistingSymbol {
  return { id, name, templateCode, companyId };
}

describe('planSymbolSync (sinvoice.py:95-142)', () => {
  test('fetching creates new symbols (test_fetch_symbols_creates_new_symbols)', () => {
    const plan = planSymbolSync({
      companies: [companyA],
      existing: [],
      lookups: new Map([[1, lookup(['C23TSA', '1/001'], ['C23TSB', '1/002'])]]),
    });
    expect(plan).toEqual({
      create: [
        { companyId: 1, name: 'C23TSA', templateCode: '1/001' },
        { companyId: 1, name: 'C23TSB', templateCode: '1/002' },
      ],
      archive: [],
      error: null,
    });
  });

  test('refetching creates no duplicates (test_fetch_symbols_no_duplicates_on_refetch)', () => {
    const plan = planSymbolSync({
      companies: [companyA],
      existing: [existingSymbol(5, 'C23TSA', '1/001', 1)],
      lookups: new Map([[1, lookup(['C23TSA', '1/001'])]]),
    });
    expect(plan.create).toEqual([]);
    expect(plan.archive).toEqual([]);
  });

  test('removed symbols are archived (test_fetch_symbols_archives_removed_symbols)', () => {
    const plan = planSymbolSync({
      companies: [companyA],
      existing: [existingSymbol(5, 'C23TSA', '1/001', 1), existingSymbol(6, 'C23TSB', '1/002', 1)],
      lookups: new Map([[1, lookup(['C23TSA', '1/001'])]]),
    });
    expect(plan.archive).toEqual([6]);
  });

  test('each company is stored independently and non-VN companies are ignored (test_fetch_symbols_multicompany)', () => {
    const plan = planSymbolSync({
      companies: [companyA, companyB, companyUs],
      existing: [],
      lookups: new Map([
        [1, lookup(['C23TSA', '1/001'])],
        [2, lookup(['C23TSB', '1/002'])],
      ]),
    });
    expect(plan.create).toEqual([
      { companyId: 1, name: 'C23TSA', templateCode: '1/001' },
      { companyId: 2, name: 'C23TSB', templateCode: '1/002' },
    ]);
  });

  test('archiving for one company leaves another company alone (test_fetch_symbols_multicompany_no_cross_archive)', () => {
    const plan = planSymbolSync({
      companies: [companyA, companyB],
      existing: [existingSymbol(5, 'C23TSA', '1/001', 1), existingSymbol(6, 'C23TSA', '1/001', 2)],
      lookups: new Map([
        [1, lookup(['C23TSB', '1/002'])],
        [2, lookup(['C23TSA', '1/001'])],
      ]),
    });
    expect(plan.create).toEqual([{ companyId: 1, name: 'C23TSB', templateCode: '1/002' }]);
    expect(plan.archive).toEqual([5]);
  });

  test('no Vietnamese company raises Odoo message', () => {
    const plan = planSymbolSync({
      companies: [companyUs],
      existing: [],
      lookups: new Map(),
    });
    expect(plan.error).toBe('Please select a Vietnamese company to fetch SInvoice symbol!');
  });

  test('a single company error is stripped of its company prefix', () => {
    const plan = planSymbolSync({
      companies: [companyA],
      existing: [],
      lookups: new Map([[1, { templates: [], error: 'bad credentials' }]]),
    });
    expect(plan.error).toBe('bad credentials');
  });

  test('several companies errors are wrapped', () => {
    const plan = planSymbolSync({
      companies: [companyA, companyB],
      existing: [],
      lookups: new Map([
        [1, { templates: [], error: 'bad credentials' }],
        [2, lookup()],
      ]),
    });
    expect(plan.error).toBe(
      'Some companies encountered issues:\n\nVN Company A: bad credentials\nNo symbols found for company VN Company B. Please check your configuration and try again.',
    );
  });

  test('a company without VAT reports and its symbols are archived', () => {
    const plan = planSymbolSync({
      companies: [{ ...companyA, hasVat: false }],
      existing: [existingSymbol(5, 'C23TSA', '1/001', 1)],
      lookups: new Map(),
    });
    expect(plan.error).toBe('VAT number is missing on company VN Company A.');
    expect(plan.archive).toEqual([5]);
  });
});
