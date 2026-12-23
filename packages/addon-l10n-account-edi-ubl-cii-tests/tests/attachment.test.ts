import { describe, expect, test } from 'bun:test';

import { attachmentNameEndsWith, checkAttachmentEncoding, XML_UTF8_DECLARATION } from '../index';
import { readFixture } from './fixture';

describe('attachment checks', () => {
  test('the filename is part of the attachment name', () => {
    const result = checkAttachmentEncoding(
      { name: 'INV_2017_00001_xrechnung.xml', content: `${XML_UTF8_DECLARATION}<a/>` },
      'xrechnung.xml',
    );
    expect(result).toEqual({ nameMatches: true, hasUtf8Declaration: true });
  });

  test('a different name or a missing declaration is reported', () => {
    const result = checkAttachmentEncoding(
      { name: 'INV_2017_00001_ubl_bis3.xml', content: '<a/>' },
      'xrechnung.xml',
    );
    expect(result).toEqual({ nameMatches: false, hasUtf8Declaration: false });
  });

  test('accepts bytes content', () => {
    const content = new TextEncoder().encode(`${XML_UTF8_DECLARATION}<a/>`);
    expect(checkAttachmentEncoding({ name: 'x.xml', content }, 'x.xml').hasUtf8Declaration).toBe(
      true,
    );
  });

  test('a real exported fixture carries the declaration', () => {
    const result = checkAttachmentEncoding(
      {
        name: 'INV_2017_00001_ubl_bis3.xml',
        content: readFixture('from_odoo/bis3_out_invoice.xml'),
      },
      'ubl_bis3.xml',
    );
    expect(result).toEqual({ nameMatches: true, hasUtf8Declaration: true });
  });

  test('the suffix check is a plain endsWith', () => {
    expect(attachmentNameEndsWith('INV_2017_00001_a_nz.xml', 'a_nz.xml')).toBe(true);
    expect(attachmentNameEndsWith('INV_2017_00001_sg.xml', 'a_nz.xml')).toBe(false);
  });
});
