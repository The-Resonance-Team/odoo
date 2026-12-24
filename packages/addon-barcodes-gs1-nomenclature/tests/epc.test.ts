import { expect, test } from 'bun:test';
import { decode } from '../index';

const F = String.fromCharCode(29);

test('Decode SGTIN-96 URI', () => {
  expect(decode('3066C4409047E140075BCD15', true)).toBe(
    'urn:epc:id:sgtin:95060001343.05.123456789',
  );
});
test('Decode SGTIN-96 Barcode Format', () => {
  expect(decode('3066C4409047E140075BCD15')).toBe(F + '0109506000134352' + F + '21123456789');
});
test('Decode SGTIN-198 URI', () => {
  expect(decode('3666C4409047E159B2C2BF100000000000000000000000000000', true)).toBe(
    'urn:epc:id:sgtin:95060001343.05.32a%2Fb',
  );
});
test('Decode SGTIN-198 Barcode Format', () => {
  expect(decode('3666C4409047E159B2C2BF100000000000000000000000000000')).toBe(
    F + '0109506000134352' + F + '2132a/b',
  );
});
test('Decode SSCC-96 URI', () => {
  expect(decode('311BA1B300CE0A6A83000000', true)).toBe('urn:epc:id:sscc:952012.03456789123');
});
test('Decode SSCC-96 Barcode Format', () => {
  expect(decode('311BA1B300CE0A6A83000000')).toBe(F + '00095201234567891235');
});
test('Decode SGLN-96 URI', () => {
  expect(decode('3276451FD46072000000162E', true)).toBe('urn:epc:id:sgln:9521141.12345.5678');
});
test('Decode SGLN-96 Barcode Format', () => {
  expect(decode('3276451FD46072000000162E')).toBe(F + '2545678' + F + '4149521141123454');
});
test('Decode SGLN-195 URI', () => {
  expect(decode('3976451FD46072CD9615F8800000000000000000000000000000', true)).toBe(
    'urn:epc:id:sgln:9521141.12345.32a%2Fb',
  );
});
test('Decode SGLN-195 Barcode Format', () => {
  expect(decode('3976451FD46072CD9615F8800000000000000000000000000000')).toBe(
    F + '25432a/b' + F + '4149521141123454',
  );
});
test('Decode unrecognized EPC', () => {
  expect(decode('006604409047014007500015')).toBe('006604409047014007500015');
});
test('Decode non hex value', () => {
  expect(decode('300123456789ABCDEFGHIJ')).toBe('300123456789ABCDEFGHIJ');
});
