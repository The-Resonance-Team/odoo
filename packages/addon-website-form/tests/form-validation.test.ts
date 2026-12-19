import { describe, expect, test } from 'bun:test';
import { MIME_TYPE_LABELS, validateFileInput } from '@odoo/addon-website-form';

// Source: odoo-old/addons/website/static/src/snippets/s_website_form/form.js:818-892.
const pdf = { name: 'a.pdf', size: 10, type: 'application/pdf' };

describe('validateFileInput', () => {
  test('accepts files within every limit', () => {
    expect(
      validateFileInput({
        files: [pdf],
        maxFilesNumber: '2',
        maxFileSize: '1',
        accept: 'application/pdf',
      }),
    ).toEqual({ valid: true });
    expect(validateFileInput({ files: [pdf] })).toEqual({ valid: true });
  });

  test('rejects too many files', () => {
    expect(validateFileInput({ files: [pdf, pdf, pdf], maxFilesNumber: '2' })).toEqual({
      valid: false,
      message: 'You have uploaded too many files(Maximum 2 files).',
    });
  });

  test('rejects a file over the size limit', () => {
    expect(
      validateFileInput({
        files: [{ name: 'big.pdf', size: 1_500_000, type: 'application/pdf' }],
        maxFileSize: '1',
      }),
    ).toEqual({
      valid: false,
      message: 'Please fill in the form correctly. The file “big.pdf” is too large. (Maximum 1 MB)',
    });
  });

  test('rejects files with a type outside accept', () => {
    expect(
      validateFileInput({
        files: [{ name: 'a.txt', size: 1, type: 'text/plain' }],
        accept: 'application/pdf,image/*',
      }),
    ).toEqual({
      valid: false,
      message:
        'The following file(s) have invalid type: a.txt. Allowed type(s): PDF files,Image files.',
    });
  });

  test('accepts a wildcard mime type and an empty file type', () => {
    expect(
      validateFileInput({
        files: [
          { name: 'b.png', size: 1, type: 'image/png' },
          { name: 'c.bin', size: 1, type: '' },
        ],
        accept: 'image/*',
      }),
    ).toEqual({ valid: true });
  });

  test('exposes the type labels', () => {
    expect(MIME_TYPE_LABELS['application/pdf']).toBe('PDF files');
  });
});
