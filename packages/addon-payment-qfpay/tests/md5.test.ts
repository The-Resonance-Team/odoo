import { describe, expect, test } from 'bun:test';

import { md5Hex } from '@odoo/addon-payment-qfpay';

const encode = (value: string): Uint8Array => new TextEncoder().encode(value);

describe('md5', () => {
  test('RFC 1321 test vectors', () => {
    expect(md5Hex(encode(''))).toBe('d41d8cd98f00b204e9800998ecf8427e');
    expect(md5Hex(encode('a'))).toBe('0cc175b9c0f1b6a831c399e269772661');
    expect(md5Hex(encode('abc'))).toBe('900150983cd24fb0d6963f7d28e17f72');
    expect(md5Hex(encode('message digest'))).toBe('f96b697d7cb7938d525a2f31aaf161d0');
    expect(md5Hex(encode('abcdefghijklmnopqrstuvwxyz'))).toBe('c3fcd3d76192e4007dfb496cca67e13b');
    expect(
      md5Hex(
        encode('12345678901234567890123456789012345678901234567890123456789012345678901234567890'),
      ),
    ).toBe('57edf4a22be3c955ac49da2e2107b67a');
  });

  test('padding boundaries (55, 56, 63, 64, 65 bytes)', () => {
    expect(md5Hex(encode('a'.repeat(55)))).toBe('ef1772b6dff9a122358552954ad0df65');
    expect(md5Hex(encode('a'.repeat(56)))).toBe('3b0c8ac703f828b04c6c197006d17218');
    expect(md5Hex(encode('a'.repeat(63)))).toBe('b06521f39153d618550606be297466d5');
    expect(md5Hex(encode('a'.repeat(64)))).toBe('014842d480b571495a4a0363793f7367');
    expect(md5Hex(encode('a'.repeat(65)))).toBe('c743a45e0d2e6a95cb859adae0248435');
  });
});
