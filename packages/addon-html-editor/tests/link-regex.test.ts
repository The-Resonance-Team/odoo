import { describe, expect, test } from 'bun:test';

import { PHONE_REGEX, URL_REGEX } from '../client';

// Ported from odoo-old/addons/html_editor/static/tests/utils/regex.test.js
// (commit 67611077d3ee).

const urlCases: [content: string, expectedUrl?: string][] = [
  ['google.com', 'google.com'],
  ['a google.com b', 'google.com'],
  ['google.com/', 'google.com/'],
  ['google.com?', 'google.com?'],
  ['google.com#', 'google.com#'],
  ['google.com!', 'google.com'],
  ['google.com)', 'google.com'],
  ['google.com(', 'google.com'],
  ['google.com/ a', 'google.com/'],
  ['google.com. a', 'google.com'],
  ['google.com, a', 'google.com'],
  ['google.com/.', 'google.com/'],
  ['google.com/,', 'google.com/'],
  ['google.com/)', 'google.com/'],
  ['google.com/]', 'google.com/'],
  ['google.com/}', 'google.com/'],
  ["google.com/'", 'google.com/'],
  ['google.com/"', 'google.com/'],
  ['google.com#.', 'google.com#'],
  ['google.com#,', 'google.com#'],
  ['google.com#)', 'google.com#'],
  ['google.com#]', 'google.com#'],
  ['google.com#}', 'google.com#'],
  ["google.com#'", 'google.com#'],
  ['google.com#"', 'google.com#'],
  ['google.com?,', 'google.com?'],
  ['google.com?.', 'google.com?'],
  ['google.com?)', 'google.com?'],
  ['google.com?]', 'google.com?'],
  ['google.com?}', 'google.com?'],
  ["google.com?'", 'google.com?'],
  ['google.com?"', 'google.com?'],
  ['google.com/.a', 'google.com/.a'],
  ['google.com/,a', 'google.com/,a'],
  ['google.com/)a', 'google.com/)a'],
  ['google.com/]a', 'google.com/]a'],
  ['google.com/}a', 'google.com/}a'],
  ["google.com/'a", "google.com/'a"],
  ['google.com/"a', 'google.com/"a'],
  ['google.com/(', 'google.com/('],
  ['google.com/[', 'google.com/['],
  ['google.com/{', 'google.com/{'],
  ['google.co.uk', 'google.co.uk'],
  ['google123.com', 'google123.com'],
  ['http://google.com', 'http://google.com'],
  ['https://google.com', 'https://google.com'],
  ['https://www.google.com', 'https://www.google.com'],
  ['https://google.shop', 'https://google.shop'],
  ['google.com/path/123/abc/4', 'google.com/path/123/abc/4'],
  ['http://google.com/home/', 'http://google.com/home/'],
  ['http://google.com/foo#test', 'http://google.com/foo#test'],
  ['x.com', 'x.com'],
  ['www.x.com', 'www.x.com'],
  ['a.bc.de', 'a.bc.de'],
  ['google.com?data=hello', 'google.com?data=hello'],
  ['google.com/foo/?data1=hello1&data2=hello2', 'google.com/foo/?data1=hello1&data2=hello2'],
  ['google.com?data=hello#anchor', 'google.com?data=hello#anchor'],
  ['www.google.com/path/1-2-3', 'www.google.com/path/1-2-3'],
  ['https://google.com/abc..def', 'https://google.com/abc..def'],
  ['https://google.com/a/b+c@d', 'https://google.com/a/b+c@d'],
  ['sub.example-website.com', 'sub.example-website.com'],
  ['http://user:password@example.com', 'http://user:password@example.com'],
  ['http://google.com/a_b', 'http://google.com/a_b'],
  ['https://google.com?query=ab.cd', 'https://google.com?query=ab.cd'],
  ["google.com/'ab'/cd", "google.com/'ab'/cd"],
  ['www.google.com/a!b/c?d,e,f#g!i', 'www.google.com/a!b/c?d,e,f#g!i'],
  ['www.google.com/a%b%c', 'www.google.com/a%b%c'],
  ["http://google.com?a.b.c&d!e#e'f", "http://google.com?a.b.c&d!e#e'f"],
];

const notUrlCases = [
  'google.shop',
  'google.shop/',
  'a.bcd.ef',
  'a.bc.d',
  'a.b.bc',
  '20.08.2022',
  '31.12',
];

const insideTextCases: [content: string, expectedUrl?: string][] = [
  ['foo.com', 'foo.com'],
  ['www.abc.abc', 'www.abc.abc'],
  ['abc.abc.com', 'abc.abc.com'],
  ['http://abc.abc.abc', 'http://abc.abc.abc'],
  [
    '1234-abc.runbot007.odoo.com/web#id=3&menu_id=221',
    '1234-abc.runbot007.odoo.com/web#id=3&menu_id=221',
  ],
];

const notInsideTextCases = ['foo.else', 'abc.abc.abc'];

const phoneCases: [value: string, isPhone: boolean][] = [
  ['+32 470 12 34 56', true],
  ['+ 32 470 12 34 56', true],
  ['+14155552671', true],
  ['0470 12 34 56', true],
  ['(415) 555-2671', true],
  ['0470-12-34-56', true],
  ['415.555.2671', true],
  ['4155552671', true],
  ['tel:+32 (0)2 123 45 67', true],
  ['tel://+1-415-555-2671', true],
  ['/3-14', false],
  ['/1234567', false],
  ['...', false],
  ['( )', false],
  ['-67', false],
];

describe('URL_REGEX', () => {
  for (const [content, expectedUrl] of urlCases) {
    test(`matches ${content}`, () => {
      expect(content.match(URL_REGEX)?.[0]).toBe(expectedUrl ?? content);
    });
  }

  for (const content of notUrlCases) {
    test(`does not match ${content}`, () => {
      expect(content).not.toMatch(URL_REGEX);
    });
  }

  for (const [content, expectedUrl] of insideTextCases) {
    test(`matches ${content} inside text`, () => {
      const text = `abc ${content} abc`;
      expect(text.match(URL_REGEX)?.[0]).toBe(expectedUrl ?? content);
    });
  }

  for (const content of notInsideTextCases) {
    test(`does not match ${content} inside text`, () => {
      expect(`abc ${content} abc`).not.toMatch(URL_REGEX);
    });
  }
});

describe('PHONE_REGEX', () => {
  for (const [value, isPhone] of phoneCases) {
    test(`${isPhone ? 'matches' : 'does not match'} ${value}`, () => {
      if (isPhone) {
        expect(value).toMatch(PHONE_REGEX);
      } else {
        expect(value).not.toMatch(PHONE_REGEX);
      }
    });
  }
});
