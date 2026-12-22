import { describe, expect, test } from 'bun:test';

import { defaultCompanyDetails, defaultReportFooter, documentInformationDates } from '../index';

describe('defaultReportFooter', () => {
  const company = {
    phone: '+49 30 123',
    email: 'info@example.de',
    website: 'https://example.de',
    vat: 'DE123456789',
  };

  test('the DIN 5008 layout drops the VAT and joins with <br> (base_document_layout.py:11-19)', () => {
    expect(defaultReportFooter(company, true)).toBe(
      '+49 30 123<br>info@example.de<br>https://example.de',
    );
  });

  test('the base layout keeps the VAT and joins with spaces (web base_document_layout.py:26-30)', () => {
    expect(defaultReportFooter(company, false)).toBe(
      '+49 30 123 info@example.de https://example.de DE123456789',
    );
  });

  test('only non-empty strings are kept', () => {
    expect(defaultReportFooter({ phone: '', email: null, website: undefined, vat: '' }, true)).toBe(
      '',
    );
    expect(defaultReportFooter({ phone: ' ', email: '', website: null }, true)).toBe(' ');
  });

  test('joined values are HTML-escaped like MarkupSafe', () => {
    expect(defaultReportFooter({ phone: 'A & B', email: '<c@d>' }, true)).toBe(
      'A &amp; B<br>&lt;c@d&gt;',
    );
  });
});

describe('defaultCompanyDetails', () => {
  test('the base default converts newlines and encloses in a div', () => {
    expect(defaultCompanyDetails('ACME GmbH\nHauptstr. 1\n\n10115 Berlin', false)).toBe(
      '<div>ACME GmbH<br>\nHauptstr. 1<br>\n<br>\n10115 Berlin</div>',
    );
  });

  test('the DIN 5008 layout collapses blank lines (base_document_layout.py:21-28)', () => {
    expect(defaultCompanyDetails('ACME GmbH\nHauptstr. 1\n\n10115 Berlin', true)).toBe(
      '<div>ACME GmbH<br>\nHauptstr. 1<br>\n10115 Berlin</div>',
    );
  });

  test('spaces around the collapsed line breaks are removed too', () => {
    expect(defaultCompanyDetails('A\n \nB', true)).toBe('<div>A<br>\nB</div>');
    expect(defaultCompanyDetails('A\n \nB', false)).toBe('<div>A<br>\n <br>\nB</div>');
  });

  test('the address is HTML-escaped like nl2br', () => {
    expect(defaultCompanyDetails('Müller & Söhne <West>', false)).toBe(
      '<div>Müller &amp; Söhne &lt;West&gt;</div>',
    );
  });

  test('an unset address is an empty div', () => {
    expect(defaultCompanyDetails(null, false)).toBe('<div></div>');
    expect(defaultCompanyDetails(undefined, true)).toBe('<div></div>');
    expect(defaultCompanyDetails('ACME', true)).toBe('<div>ACME</div>');
  });
});

describe('documentInformationDates', () => {
  test('the due and delivery dates are the 7th of the current month (base_document_layout.py:39-41)', () => {
    expect(documentInformationDates('2026-12-22')).toEqual({
      invoiceDate: '2026-12-22',
      dueDate: '2026-12-07',
      deliveryDate: '2026-12-07',
    });
    expect(documentInformationDates('2026-01-31').dueDate).toBe('2026-01-07');
    expect(documentInformationDates('2024-02-29').dueDate).toBe('2024-02-07');
    expect(documentInformationDates('2026-12-07').dueDate).toBe('2026-12-07');
  });

  test('an impossible date is rejected', () => {
    expect(() => documentInformationDates('2026-13-01')).toThrow();
    expect(() => documentInformationDates('not-a-date')).toThrow();
  });
});
