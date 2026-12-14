// Ports of the pure UTM model helpers. utm ships no test for these methods,
// so every case derives from the Odoo source; the unlink check also follows
// test_utm_consistency.py:42-51.
import { describe, expect, test } from 'bun:test';

import {
  campaignDefaults,
  checkProtectedUtmUnlink,
  generateSourceName,
  tagColorFromDraw,
  UTM_MEDIUM_DEFAULTS,
  UTM_STAGE_DEFAULTS,
} from '../index';

describe('utm.source._generate_name (utm_source.py:25-41)', () => {
  const input = {
    content: 'Hello',
    createDate: '2024-05-06 07:08:09',
    modelDescription: 'Contact',
  };

  test('no content gives false', () => {
    expect(generateSourceName({ ...input, content: '' })).toBe(false);
  });

  test('newlines become spaces and the date is truncated', () => {
    expect(generateSourceName({ ...input, content: 'Hello\nWorld' })).toBe(
      'Hello World (Contact created on 2024-05-06)',
    );
  });

  test('23 characters are kept and 24 are cut to 20 plus ...', () => {
    const short = 'abcdefghijklmnopqrstuvw';
    expect(generateSourceName({ ...input, content: short })).toBe(
      `${short} (Contact created on 2024-05-06)`,
    );
    const long = 'abcdefghijklmnopqrstuvwx';
    expect(generateSourceName({ ...input, content: long })).toBe(
      'abcdefghijklmnopqrst... (Contact created on 2024-05-06)',
    );
  });

  test('length counts code points like Python', () => {
    const emoji = '\u{1F600}';
    const content = emoji.repeat(24);
    expect(generateSourceName({ ...input, content })).toBe(
      `${emoji.repeat(20)}... (Contact created on 2024-05-06)`,
    );
  });

  test('a date-only create date is kept', () => {
    expect(generateSourceName({ ...input, createDate: '2024-05-06' })).toBe(
      'Hello (Contact created on 2024-05-06)',
    );
  });
});

describe('unlink protection (utm_medium.py:29-45; utm_source.py:43-59)', () => {
  const refs: Record<string, { id: number; name: string }> = {
    'utm.utm_medium_email': { id: 5, name: 'Email' },
    'utm.utm_source_mailing': { id: 7, name: 'Mass Mailing' },
  };
  const resolve = (xmlId: string) => refs[xmlId] ?? false;

  test("a protected medium is blocked with Odoo's message", () => {
    expect(checkProtectedUtmUnlink('utm.medium', [5], resolve)).toEqual({
      xmlId: 'utm.utm_medium_email',
      name: 'Email',
      message:
        "Oops, you can't delete the Medium 'Email'.\nDoing so would be like tearing down a load-bearing wall \u2014 not the best idea.",
    });
  });

  test("a protected source is blocked with Odoo's message", () => {
    expect(checkProtectedUtmUnlink('utm.source', [7], resolve)).toEqual({
      xmlId: 'utm.utm_source_mailing',
      name: 'Mass Mailing',
      message:
        "Oops, you can't delete the Source 'Mass Mailing'.\nDoing so would be like tearing down a load-bearing wall \u2014 not the best idea.",
    });
  });

  test('other records and missing references are allowed', () => {
    expect(checkProtectedUtmUnlink('utm.medium', [99], resolve)).toBeNull();
    expect(checkProtectedUtmUnlink('utm.medium', [], resolve)).toBeNull();
    expect(checkProtectedUtmUnlink('utm.source', [5], () => false)).toBeNull();
  });
});

describe('utm.tag._default_color (utm_tag.py:16-22)', () => {
  test('maps a [0, 1) draw onto 1..11 inclusive', () => {
    expect(tagColorFromDraw(0)).toBe(1);
    expect(tagColorFromDraw(0.5)).toBe(6);
    expect(tagColorFromDraw(10 / 11)).toBe(11);
    expect(tagColorFromDraw(0.999)).toBe(11);
  });

  test('rejects a draw outside [0, 1)', () => {
    expect(() => tagColorFromDraw(-0.1)).toThrow(RangeError);
    expect(() => tagColorFromDraw(1)).toThrow(RangeError);
  });
});

describe('field defaults (utm_campaign.py:12-29; utm_medium.py:15; utm_stage.py:16)', () => {
  test('campaign defaults use the current user and first stage', () => {
    expect(campaignDefaults(7, 3)).toEqual({
      active: true,
      userId: 7,
      stageId: 3,
      isAutoCampaign: false,
    });
    expect(campaignDefaults(7, false).stageId).toBe(false);
  });

  test('medium and stage literal defaults', () => {
    expect(UTM_MEDIUM_DEFAULTS).toEqual({ active: true });
    expect(UTM_STAGE_DEFAULTS).toEqual({ sequence: 1 });
  });
});
