import { describe, expect, test } from 'bun:test';

import {
  makeGloryHeader,
  parseGloryResult,
  parseGloryXml,
  parseVerificationInfo,
  serializeGloryXml,
} from '../index';

// Odoo 20 source: addons/pos_glory_cash/static/src/utils/glory_xml.js
// Odoo tests: addons/pos_glory_cash/static/tests/glory_xml.test.js

const TEST_XML = '<MockElement mockattribute="mock value">Mock Content</MockElement>';
const TEST_XML_WITH_CHILD = '<MockElement><ChildElement>Child Content</ChildElement></MockElement>';
const TEST_XML_MULTI_ELEMENT =
  '<MockElement mockattribute="mock value 0">Mock Content 0</MockElement>' +
  '<MockElement mockattribute="mock value 1">Mock Content 1</MockElement>' +
  '<MockElement mockattribute="mock value 2">Mock Content 2</MockElement>';

const TEST_XML_WITH_CONTROL_CHARS = `\x04${TEST_XML}\0`;

describe('parse glory xml', () => {
  test('parses simple XML correctly', async () => {
    const result = await parseGloryXml(new Blob([TEST_XML]));

    expect(result).toHaveLength(1);
    expect(result[0].tagName).toBe('MockElement');
    expect(result[0].textContent).toBe('Mock Content');
    expect(result[0].getAttribute('mockattribute')).toBe('mock value');
  });

  test('parses simple XML with control characters correctly', async () => {
    const result = await parseGloryXml(new Blob([TEST_XML_WITH_CONTROL_CHARS]));

    expect(result).toHaveLength(1);
    expect(result[0].tagName).toBe('MockElement');
    expect(result[0].textContent).toBe('Mock Content');
    expect(result[0].getAttribute('mockattribute')).toBe('mock value');
  });

  test('parses XML with multiple elements correctly', async () => {
    const result = await parseGloryXml(new Blob([TEST_XML_MULTI_ELEMENT]));

    expect(result).toHaveLength(3);
    for (const index of [0, 1, 2]) {
      expect(result[index].tagName).toBe('MockElement');
      expect(result[index].textContent).toBe(`Mock Content ${index}`);
      expect(result[index].getAttribute('mockattribute')).toBe(`mock value ${index}`);
    }
  });
});

describe('serialize glory xml', () => {
  test('serializes a simple element correctly', () => {
    const result = serializeGloryXml({
      name: 'MockElement',
      attributes: { mockattribute: 'mock value' },
      children: ['Mock Content'],
    });

    expect(result).toBe(`${TEST_XML}\0`);
  });

  test('serializes an element with children correctly', () => {
    const result = serializeGloryXml({
      name: 'MockElement',
      children: [
        {
          name: 'ChildElement',
          children: ['Child Content'],
        },
      ],
    });

    expect(result).toBe(`${TEST_XML_WITH_CHILD}\0`);
  });
});

describe('make glory header', () => {
  test("sets the ID to 'OdooPos'", () => {
    const result = makeGloryHeader(1) as Array<{ name: string; children?: readonly unknown[] }>;

    expect(result[0].name).toBe('Id');
    expect(result[0].children?.[0]).toBe('OdooPos');
  });

  test('sets the sequence number to the provided number', () => {
    const result = makeGloryHeader(1) as Array<{ name: string; children?: readonly unknown[] }>;

    expect(result[1].name).toBe('SeqNo');
    expect(parseInt(String(result[1].children?.[0]), 10)).toBe(1);
  });

  test('pads the sequence number to 11 characters', () => {
    const result = makeGloryHeader(1) as Array<{ name: string; children?: readonly unknown[] }>;

    expect(result[1].name).toBe('SeqNo');
    expect(result[1].children?.[0]).toBe('00000000001');
  });

  test('sets the session ID to the provided value', () => {
    const result = makeGloryHeader(1, 'mockSessionId') as Array<{
      name: string;
      children?: readonly unknown[];
    }>;

    expect(result[2].name).toBe('SessionID');
    expect(result[2].children?.[0]).toBe('mockSessionId');
  });

  test('does not include the session ID if it is empty', () => {
    const result = makeGloryHeader(1, '');

    expect(result).toHaveLength(2);
  });
});

describe('parseGloryResult', () => {
  test('maps known result codes', () => {
    expect(parseGloryResult({ getAttribute: () => '0' })).toBe('SUCCESS');
    expect(parseGloryResult({ getAttribute: () => '10' })).toBe('CHANGE_SHORTAGE');
    expect(parseGloryResult({ getAttribute: () => '22' })).toBe('SESSION_TIMEOUT');
  });

  test('returns UNKNOWN_STATUS for unknown codes', () => {
    expect(parseGloryResult({ getAttribute: () => '999' })).toBe('UNKNOWN_STATUS_999');
  });
});

describe('parseVerificationInfo', () => {
  function node(devid: string, val: string) {
    return {
      getAttribute: (name: string) => (name === 'devid' ? devid : name === 'val' ? val : null),
    };
  }

  test('returns 0 when nothing requires verification', () => {
    const xml = { getElementsByTagName: () => [] };
    expect(parseVerificationInfo(xml)).toBe(0);
  });

  test('returns 2 when only notes require verification', () => {
    const xml = {
      getElementsByTagName: (name: string) =>
        name === 'RequireVerifyDenomination' ? [node('1', '1')] : [],
    };
    expect(parseVerificationInfo(xml)).toBe(2);
  });

  test('returns 3 when only coins require verification', () => {
    const xml = {
      getElementsByTagName: (name: string) =>
        name === 'RequireVerifyMixStacker' ? [node('2', '1')] : [],
    };
    expect(parseVerificationInfo(xml)).toBe(3);
  });

  test('returns 1 when notes and coins require verification', () => {
    const xml = {
      getElementsByTagName: (name: string) => {
        if (name === 'RequireVerifyDenomination') return [node('1', '1')];
        if (name === 'RequireVerifyCollectionContainer') return [node('2', '1')];
        return [];
      },
    };
    expect(parseVerificationInfo(xml)).toBe(1);
  });
});
