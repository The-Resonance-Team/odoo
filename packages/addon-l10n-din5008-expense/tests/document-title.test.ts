import { describe, expect, test } from 'bun:test';

import {
  DIN5008_FALLBACK_DOCUMENT_TITLE,
  EXPENSE_DOCUMENT_TITLE,
  din5008DocumentTitle,
  expenseDocumentTitle,
  expenseReportTitle,
  type ReportDocument,
} from '@odoo/addon-l10n-din5008-expense';

// Expected values are transcribed from the Odoo 20 templates:
// l10n_din5008_expense/report/hr_expense_report.xml:5-9 and
// l10n_din5008/report/din5008_report.xml:105-114.

const expense = (name: string | null = 'Flight Ticket'): ReportDocument => ({
  model: 'hr.expense',
  name,
});
const move = (name: string | null = 'INV/2026/00001'): ReportDocument => ({
  model: 'account.move',
  name,
});

describe('expenseDocumentTitle', () => {
  test('renders Expenses Report for an hr.expense document', () => {
    expect(expenseDocumentTitle(expense())).toBe('Expenses Report');
    expect(EXPENSE_DOCUMENT_TITLE).toBe('Expenses Report');
  });

  test('renders nothing for another model', () => {
    expect(expenseDocumentTitle(move())).toBeNull();
    expect(expenseDocumentTitle({ model: 'hr.expense.sheet' })).toBeNull();
  });

  test('renders nothing without a document', () => {
    expect(expenseDocumentTitle(null)).toBeNull();
    expect(expenseDocumentTitle(undefined)).toBeNull();
  });
});

describe('din5008DocumentTitle', () => {
  test('falls back to Invoice when neither o nor docs is set', () => {
    expect(din5008DocumentTitle({})).toBe('Invoice');
    expect(DIN5008_FALLBACK_DOCUMENT_TITLE).toBe('Invoice');
  });

  test('the no-record fallback wins over a title override', () => {
    expect(din5008DocumentTitle({ title: 'Expenses Report' })).toBe('Invoice');
    expect(din5008DocumentTitle({ docs: [], title: 'Expenses Report' })).toBe('Invoice');
  });

  test('a rendered title wins over the document name', () => {
    expect(din5008DocumentTitle({ document: expense(), title: 'Expenses Report' })).toBe(
      'Expenses Report',
    );
    expect(din5008DocumentTitle({ document: move(), title: 'Credit Note' })).toBe('Credit Note');
  });

  test('an empty title falls through to the name', () => {
    expect(din5008DocumentTitle({ document: expense(), title: '' })).toBe('Flight Ticket');
    expect(din5008DocumentTitle({ document: expense(), title: null })).toBe('Flight Ticket');
  });

  test('falls back to o.name when the model has a name field', () => {
    expect(din5008DocumentTitle({ document: move('INV/2026/00002') })).toBe('INV/2026/00002');
    expect(din5008DocumentTitle({ document: expense('Hotel') })).toBe('Hotel');
  });

  test('renders nothing when the model has no name field', () => {
    expect(din5008DocumentTitle({ document: { model: 'res.company' } })).toBe('');
  });

  test('renders an empty name as nothing', () => {
    expect(din5008DocumentTitle({ document: { model: 'hr.expense', name: null } })).toBe('');
  });

  test('o falls back to docs[0] before the name check', () => {
    expect(din5008DocumentTitle({ docs: [move('INV/2026/00003')] })).toBe('INV/2026/00003');
    expect(din5008DocumentTitle({ document: null, docs: [expense('Taxi')] })).toBe('Taxi');
  });

  test('a title without o still renders when docs are present', () => {
    expect(din5008DocumentTitle({ docs: [expense()], title: 'Expenses Report' })).toBe(
      'Expenses Report',
    );
  });
});

describe('expenseReportTitle', () => {
  test('titles the expense report Expenses Report', () => {
    expect(expenseReportTitle(expense())).toBe('Expenses Report');
    expect(expenseReportTitle(expense('Taxi'), [expense('Taxi')])).toBe('Expenses Report');
  });

  test('keeps the name fallback for a non-expense document', () => {
    expect(expenseReportTitle(move())).toBe('INV/2026/00001');
    expect(expenseReportTitle({ model: 'res.company' })).toBe('');
  });

  test('uses docs[0] when o is unset', () => {
    expect(expenseReportTitle(null, [expense('Train')])).toBe('Train');
    expect(expenseReportTitle(null, [])).toBe('Invoice');
  });
});
