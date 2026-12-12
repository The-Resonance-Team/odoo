import { describe, expect, test } from 'bun:test';

import {
  computeSessionCode,
  computeSessionLink,
  generateSessionCodes,
  joinUrl,
  prepareMostVotedAnswers,
} from '../index';

// Odoo 20 source: odoo-old/addons/survey/models/survey_survey.py (pinned
// 67611077d3ee)
//   _compute_session_code          :331-338
//   _compute_session_link          :341-350
//   _get_session_most_voted_answers:934-972
//   _generate_session_codes        :1298-1323
// Odoo tests: odoo-old/addons/survey/tests/test_survey.py
// (test_session_code_generation :352-364).

describe('generateSessionCodes (_generate_session_codes, :1298-1323)', () => {
  test('the Odoo case: 30 surveys get 30 unique non-empty codes', () => {
    // test_survey.py:352-364 (test_session_code_generation).
    let next = 1000;
    const codes = generateSessionCodes({
      codeCount: 30,
      excludedCodes: [],
      existingCodes: [],
      randomInt: () => next++,
    });
    expect(codes.length).toBe(30);
    expect(codes.every((code) => typeof code === 'string' && code.length > 0)).toBe(true);
    expect(new Set(codes).size).toBe(30);
  });

  test('existing and excluded codes are never reused', () => {
    let next = 1000;
    const codes = generateSessionCodes({
      codeCount: 2,
      excludedCodes: ['1000'],
      existingCodes: ['1001'],
      randomInt: () => next++,
    });
    expect(codes).toEqual(['1002', '1003']);
  });

  test('codes grow to more digits when the short range is exhausted', () => {
    // Every draw stays on the current lower bound: one unique 4-digit code,
    // then the 5-digit range adds a second one.
    const codes = generateSessionCodes({
      codeCount: 2,
      excludedCodes: [],
      existingCodes: [],
      randomInt: (lower) => lower,
    });
    expect(codes).toEqual(['1000', '10000']);
  });

  test('a missing code is null when nothing unique can be drawn', () => {
    const codes = generateSessionCodes({
      codeCount: 2,
      excludedCodes: ['1000'],
      existingCodes: [],
      randomInt: () => 1000,
    });
    expect(codes).toEqual([null, null]);
  });
});

describe('computeSessionCode (_compute_session_code, :331-338)', () => {
  test('an existing code is kept', () => {
    expect(
      computeSessionCode({
        sessionCode: '4321',
        excludedCodes: ['1111'],
        existingCodes: ['2222'],
        randomInt: () => 1111,
      }),
    ).toBe('4321');
  });

  test('an empty code is generated avoiding excluded and existing codes', () => {
    let next = 1111;
    expect(
      computeSessionCode({
        sessionCode: null,
        excludedCodes: ['1112'],
        existingCodes: ['1111'],
        randomInt: () => next++,
      }),
    ).toBe('1113');
    expect(
      computeSessionCode({
        sessionCode: null,
        excludedCodes: ['1111'],
        existingCodes: [],
        randomInt: () => 1111,
      }),
    ).toBeNull();
  });
});

describe('joinUrl (odoo/tools/urls.py:20-81)', () => {
  test('the Odoo docstring examples', () => {
    expect(joinUrl('https://api.example.com/v1/?bar=fiz', '/users/42?bar=bob')).toBe(
      'https://api.example.com/v1/users/42?bar=bob',
    );
    expect(joinUrl('https://example.com/data/', '/?lang=fr')).toBe(
      'https://example.com/data/?lang=fr',
    );
  });

  test('duplicate slashes are normalized and dot segments refused', () => {
    expect(joinUrl('https://example.com/foo/', 'bar')).toBe('https://example.com/foo/bar');
    expect(joinUrl('https://example.com', '/s/1234')).toBe('https://example.com/s/1234');
    expect(() => joinUrl('https://example.com/foo', '../bar')).toThrow();
  });

  test('an absolute extra URL must match the base', () => {
    expect(() => joinUrl('https://example.com/foo', 'http://8.8.8.8/foo')).toThrow();
    expect(() => joinUrl('https://example.com/foo', 'https://example.com/foobar')).toThrow();
    expect(joinUrl('https://example.com/foo/', 'https://example.com/foo/bar')).toBe(
      'https://example.com/foo/bar',
    );
  });

  test('dot segments are refused after percent-decoding', () => {
    expect(() => joinUrl('https://example.com/foo', '/%2e%2e/bar')).toThrow();
    expect(() => joinUrl('https://example.com/foo', '/%2E%2E/bar')).toThrow();
  });
});

describe('computeSessionLink (_compute_session_link, :341-350)', () => {
  test('the short URL with a code, the start URL without one', () => {
    expect(
      computeSessionLink({
        sessionCode: '1234',
        baseUrl: 'https://example.com',
        startUrl: '/survey/start/token',
      }),
    ).toBe('https://example.com/s/1234');
    expect(
      computeSessionLink({
        sessionCode: null,
        baseUrl: 'https://example.com',
        startUrl: '/survey/start/token',
      }),
    ).toBe('https://example.com/survey/start/token');
  });
});

describe('prepareMostVotedAnswers (_get_session_most_voted_answers, :934-972)', () => {
  test('the most voted answer per question', () => {
    expect(
      prepareMostVotedAnswers([
        { questionId: 1, suggestedAnswerId: 10 },
        { questionId: 1, suggestedAnswerId: 11 },
        { questionId: 1, suggestedAnswerId: 11 },
        { questionId: 2, suggestedAnswerId: 20 },
        { questionId: 2, suggestedAnswerId: null },
      ]),
    ).toEqual([
      { questionId: 1, answerId: 11 },
      { questionId: 2, answerId: 20 },
    ]);
  });

  test('a tie keeps the first answer seen', () => {
    expect(
      prepareMostVotedAnswers([
        { questionId: 1, suggestedAnswerId: 10 },
        { questionId: 1, suggestedAnswerId: 11 },
      ]),
    ).toEqual([{ questionId: 1, answerId: 10 }]);
  });
});
