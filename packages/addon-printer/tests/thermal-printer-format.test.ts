import { describe, expect, test } from 'bun:test';

import { EPOS_PAPER_WIDTH_DOTS, thermalPrinterFormat } from '../index';
import { makePngBytes } from './helpers';

// Odoo 20 source: odoo-old/addons/printer/models/ir_actions_report.py
//   thermal_printer_format :28-46
// Odoo test cases: addons/printer/tests/test_thermal_printer_format.py

function decodeXml(result: Uint8Array): string {
  return new TextDecoder().decode(result);
}

describe('thermalPrinterFormat', () => {
  test('returns bytes', () => {
    const result = thermalPrinterFormat(makePngBytes(100, 200));
    expect(result).toBeInstanceOf(Uint8Array);
  });

  test('output is valid XML', () => {
    const result = thermalPrinterFormat(makePngBytes(100, 200));
    const xml = decodeXml(result);
    // DOMParser is not available in Bun; verify basic well-formedness by
    // checking the envelope structure Odoo emits.
    expect(xml).toContain('<s:Envelope');
    expect(xml).toContain('</s:Envelope>');
    expect(xml).toContain('<epos-print');
    expect(xml).toContain('</epos-print>');
  });

  test('output width is 576', () => {
    const result = decodeXml(thermalPrinterFormat(makePngBytes(100, 200)));
    expect(result).toContain(`width="${EPOS_PAPER_WIDTH_DOTS}"`);
  });

  test('aspect ratio preserved', () => {
    const originalW = 100;
    const originalH = 200; // 1:2 ratio
    const result = decodeXml(thermalPrinterFormat(makePngBytes(originalW, originalH)));
    const expectedHeight = Math.trunc(originalH * (EPOS_PAPER_WIDTH_DOTS / originalW));
    expect(result).toContain(`height="${expectedHeight}"`);
  });

  test('landscape image is rotated', () => {
    // 400 wide x 100 tall -> after 90° rotation: 100 wide x 400 tall
    const result = decodeXml(thermalPrinterFormat(makePngBytes(400, 100)));
    const expectedHeight = Math.trunc(400 * (EPOS_PAPER_WIDTH_DOTS / 100));
    expect(result).toContain(`height="${expectedHeight}"`);
  });

  test('portrait image not rotated', () => {
    const result = decodeXml(thermalPrinterFormat(makePngBytes(100, 400)));
    const expectedHeight = Math.trunc(400 * (EPOS_PAPER_WIDTH_DOTS / 100));
    expect(result).toContain(`height="${expectedHeight}"`);
  });

  test('square image not rotated', () => {
    const result = decodeXml(thermalPrinterFormat(makePngBytes(200, 200)));
    expect(result).toContain('height="576"');
  });

  test('base64 payload is valid', () => {
    const result = decodeXml(thermalPrinterFormat(makePngBytes(100, 200)));
    const start = result.indexOf('align="center">') + 'align="center">'.length;
    const end = result.indexOf('</image>');
    const payload = result.slice(start, end);
    // Valid base64: decode round-trips and contains only base64 chars.
    expect(() => Buffer.from(payload, 'base64')).not.toThrow();
    const decoded = Buffer.from(payload, 'base64');
    expect(decoded.length).toBeGreaterThan(0);
    // Re-encoding should be stable for a canonical base64 payload.
    expect(decoded.toString('base64')).toBe(payload);
  });

  test('contains cut element', () => {
    const result = decodeXml(thermalPrinterFormat(makePngBytes(100, 200)));
    expect(result).toContain('<cut type="feed"');
  });

  test('accepts grayscale input', () => {
    const result = thermalPrinterFormat(makePngBytes(100, 200, 'L'));
    expect(result).toBeInstanceOf(Uint8Array);
  });

  test('accepts RGBA input', () => {
    const result = thermalPrinterFormat(makePngBytes(100, 200, 'RGBA'));
    expect(result).toBeInstanceOf(Uint8Array);
  });

  test('rotateLandscape false keeps landscape orientation', () => {
    // Mirrors Odoo get_print_jobs: thermal_printer_format(image, rotate_landscape=False).
    // A 576x256 landscape image should stay 576x256 (no rotation).
    const result = decodeXml(
      thermalPrinterFormat(makePngBytes(576, 256), { rotateLandscape: false }),
    );
    expect(result).toContain('height="256"');
  });
});
