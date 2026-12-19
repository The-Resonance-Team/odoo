import { describe, expect, test } from 'bun:test';

import {
  formatList,
  formatPeppolErrorHeader,
  formatWrongExemptedTaxes,
  getEbmsMessage,
  getExceptionMessage,
  getPeppolErrorMessage,
  humanizeErrorLine,
  renderPeppolErrors,
} from '../index';

describe('Peppol error messages', () => {
  test('standard codes keep Odoo exact text', () => {
    expect(getExceptionMessage({ code: 101 })).toBe('Something went wrong with your request');
    expect(getExceptionMessage({ code: 103 })).toBe('The document could not be validated.');
    expect(getExceptionMessage({ code: 105 })).toBe(
      'The XML document is not valid according to the XSD Schema.',
    );
    expect(getExceptionMessage({ code: 207 })).toBe(
      'The Peppol Participant cannot receive this document type.',
    );
  });

  test('a one-argument message is filled, or uses <unknown> when missing', () => {
    expect(getExceptionMessage({ code: 102, args: ['peppol.url'] })).toBe(
      'Proxy error, please contact Odoo (missing "peppol.url" - please make sure that it was loaded from the configuration panel)',
    );
    expect(getExceptionMessage({ code: 102 })).toBe(
      'Proxy error, please contact Odoo (missing "<unknown>" - please make sure that it was loaded from the configuration panel)',
    );
  });

  test('an unknown standard code falls back', () => {
    expect(getExceptionMessage({ code: 999, args: [] })).toContain('Unknown Peppol Error:');
  });

  test('ebMS codes keep Odoo exact text', () => {
    expect(getEbmsMessage({ ebms_code: 4 })).toBe('Other');
    expect(getEbmsMessage({ ebms_code: 50, args: ['10MB'] })).toBe(
      'The size of the data part in a fragment message is greater than 10MB',
    );
    expect(getEbmsMessage({ ebms_code: 50 })).toBe(
      'The size of the data part in a fragment message is greater than <unknown>',
    );
  });
});

describe('getPeppolErrorMessage', () => {
  test('a non-general ebMS code wins over the standard code', () => {
    const error = getPeppolErrorMessage({ ebms_code: 3, code: 101 });
    expect(error.source).toBe('ebms');
    expect(error.message).toContain('inconsistent either with the content');
  });

  test('ebMS code 4 falls back to the standard code', () => {
    const error = getPeppolErrorMessage({ ebms_code: 4, code: 101 });
    expect(error.source).toBe('standard');
    expect(error.message).toBe('Something went wrong with your request');
  });

  test('the allowed full messages (105, 106) use the IAP message', () => {
    const error = getPeppolErrorMessage({
      code: 105,
      message: '[PEPPOL-EN16931-R010] full detail',
    });
    expect(error.source).toBe('raw');
    expect(error.message).toBe('[PEPPOL-EN16931-R010] full detail');
  });

  test('a JSON-RPC data.context wraps the real values', () => {
    const error = getPeppolErrorMessage({
      code: 0,
      data: { context: { code: 202, subject: 'participant' } },
    });
    expect(error.code).toBe(202);
    expect(error.subject).toBe('participant');
    expect(error.message).toContain("This user's is not a Peppol User.");
  });

  test('no code and no message uses the Odoo fallback', () => {
    expect(getPeppolErrorMessage({}).message).toBe('Not able to retrieve error message');
  });

  test('the header matches Odoo markup', () => {
    const error = getPeppolErrorMessage({ code: 101, subject: 'Invoice' });
    expect(formatPeppolErrorHeader(error)).toBe(
      'Peppol Error [code=101] : <strong>Invoice</strong>',
    );
  });
});

describe('Peppol error rendering', () => {
  test('a known bracket code is humanized', () => {
    expect(humanizeErrorLine('[BR-11] whatever')).toBe(
      "Missing Buyer Country. Please add the Country Code to the client's contact information.",
    );
    expect(humanizeErrorLine('[UNKNOWN-1] whatever')).toBe('[UNKNOWN-1] whatever');
  });

  test('caller overrides handle move-dependent codes', () => {
    expect(
      humanizeErrorLine('[PEPPOL-EN16931-P0105] detail', {
        'PEPPOL-EN16931-P0105': 'tax message',
      }),
    ).toBe('tax message');
  });

  test('with a move the bracket lines become a bullet list', () => {
    const html = renderPeppolErrors('[BR-11] x\nnot an error\n[BR-47] y', {
      humanize: humanizeErrorLine,
    });
    expect(html).toContain('<ul class="mb-0">');
    expect(html).toContain('<li>Missing Buyer Country.');
    expect(html).toContain('<li>Missing VAT category code.');
    expect(html).not.toContain('not an error');
  });

  test('without a move the whole message is one bullet', () => {
    expect(renderPeppolErrors('raw')).toBe('<ul class="mb-0"><li>raw</li></ul>');
  });

  test('without bracket lines the message stays one bullet', () => {
    expect(renderPeppolErrors('only text', { humanize: humanizeErrorLine })).toBe(
      '<ul class="mb-0"><li>only text</li></ul>',
    );
  });

  test('formatList follows the English CLDR list', () => {
    expect(formatList([])).toBe('');
    expect(formatList(['a'])).toBe('a');
    expect(formatList(['a', 'b'])).toBe('a and b');
    expect(formatList(['a', 'b', 'c'])).toBe('a, b, and c');
  });

  test('wrong exempted taxes keep the matching reason and wrong category', () => {
    expect(
      formatWrongExemptedTaxes(
        [
          { ublCiiTaxCategoryCode: 'S', ublCiiTaxExemptionReasonCode: 'VATEX-EU-O', htmlLink: 'A' },
          { ublCiiTaxCategoryCode: 'O', ublCiiTaxExemptionReasonCode: 'VATEX-EU-O', htmlLink: 'B' },
          {
            ublCiiTaxCategoryCode: 'S',
            ublCiiTaxExemptionReasonCode: 'VATEX-EU-AE',
            htmlLink: 'C',
          },
          { ublCiiTaxCategoryCode: 'S', ublCiiTaxExemptionReasonCode: 'VATEX_EU_O', htmlLink: 'D' },
        ],
        'O',
        'VATEX-EU-O',
      ),
    ).toBe('A, D');
  });
});
