import { describe, expect, test } from 'bun:test';

import {
  emailNormalize,
  emailSplit,
  emailSplitAndFormat,
  formatAddress,
  normalizeEmailAddress,
  parseEmailTuples,
  splitEmailList,
} from '../email';

// Odoo 20 source: odoo-old/odoo/tools/mail.py (pinned 67611077d3ee)
//   email_split_tuples     :823-868
//   email_split            :870-873
//   email_split_and_format :875-878
//   email_normalize        :894-928
//   _normalize_email       :942-971
//   formataddr             :1048-1090
// and odoo-old/addons/survey/wizard/survey_invite.py:14 (the separator regex).
// Odoo cases: odoo-old/addons/survey/tests/test_survey_invite.py
//   test_survey_invite_public :219-238
//   test_survey_invite_token  :240-258
//   test_survey_invite_token_by_email_nosignup :286-311

describe('splitEmailList (survey_invite.py:14)', () => {
  test('splits on semicolons, commas and newlines', () => {
    expect(splitEmailList('a@x.com, b@x.com; c@x.com\nd@x.com\re@x.com')).toEqual([
      'a@x.com',
      ' b@x.com',
      ' c@x.com',
      'd@x.com',
      'e@x.com',
    ]);
  });
});

describe('parseEmailTuples (email_split_tuples, :823-868)', () => {
  test('an angle address keeps its name', () => {
    expect(parseEmailTuples('Raoulette Vignolette <test2@example.com>')).toEqual([
      { name: 'Raoulette Vignolette', email: 'test2@example.com' },
    ]);
    expect(parseEmailTuples('"Raoulette Vignolette" <test2@example.com>')).toEqual([
      { name: 'Raoulette Vignolette', email: 'test2@example.com' },
    ]);
  });

  test('a bare address has no name', () => {
    expect(parseEmailTuples('test1@example.com')).toEqual([
      { name: '', email: 'test1@example.com' },
    ]);
  });

  test('an unquoted name before the address is recovered from spaces', () => {
    expect(parseEmailTuples('Raoulette Vignolette test2@example.com')).toEqual([
      { name: 'Raoulette Vignolette', email: 'test2@example.com' },
    ]);
  });

  test('a chunk without an at sign is dropped', () => {
    expect(parseEmailTuples('not an email')).toEqual([]);
    expect(parseEmailTuples('')).toEqual([]);
  });
});

describe('formatAddress (formataddr, :1048-1090)', () => {
  test('a named address is quoted', () => {
    expect(formatAddress('John Doe', 'johndoe@example.com')).toBe(
      '"John Doe" <johndoe@example.com>',
    );
  });

  test('an empty name gives the bare address', () => {
    expect(formatAddress('', 'johndoe@example.com')).toBe('johndoe@example.com');
  });

  test('quotes and backslashes are escaped', () => {
    expect(formatAddress('A "B" \\ C', 'x@example.com')).toBe('"A \\"B\\" \\\\ C" <x@example.com>');
  });
});

describe('emailSplitAndFormat (email_split_and_format, :875-878)', () => {
  test('formats every address of the text (test_survey_invite_public)', () => {
    expect(
      emailSplitAndFormat('test1@example.com, Raoulette Vignolette <test2@example.com>'),
    ).toEqual(['test1@example.com', '"Raoulette Vignolette" <test2@example.com>']);
  });
});

describe('emailSplit (email_split, :870-873)', () => {
  test('returns the addresses only', () => {
    expect(emailSplit('Name <a@b.com>')).toEqual(['a@b.com']);
  });
});

describe('emailNormalize and _normalize_email (:894-961)', () => {
  test('a named address is normalized to its lowercased address', () => {
    expect(emailNormalize('Name <NaMe@DoMaIn.CoM>')).toBe('name@domain.com');
  });

  test('a non-ASCII local part keeps its case, the domain is lowered', () => {
    expect(normalizeEmailAddress('Ünïcode@Example.COM')).toBe('Ünïcode@example.com');
  });

  test('strict mode refuses several addresses, non-strict keeps the first', () => {
    expect(emailNormalize('a@x.com, b@x.com')).toBeNull();
    expect(emailNormalize('a@x.com, b@x.com', false)).toBe('a@x.com');
  });

  test('no address gives null', () => {
    expect(emailNormalize('nothing here')).toBeNull();
  });
});
