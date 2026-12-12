import { describe, expect, test } from 'bun:test';

import {
  checkPhoneField,
  computeBlacklisted,
  computePhoneFormatted,
  computePhoneSanitized,
  getPhoneMobileSearchFields,
  getSanitizeTriggers,
  planPhoneMobileSearch,
  planSearchSanitizedBlacklisted,
  stripPhoneFormatting,
} from '../index';
import { createFakeProvider } from './fake-provider';

// Odoo 20 source: odoo-old/addons/phone_validation/models/mail_thread_phone.py
//   PHONE_REGEX_PATTERN :10, _phone_get_phone_mobile_search_fields :54-66,
//   _search_phone_mobile_search :92-146, _compute_phone_sanitized :148-157,
//   _compute_phone_formatted :159-162, _compute_blacklisted :164-180,
//   _search_phone_sanitized_blacklisted :182-204, _assert_phone_field :206-210,
//   _phone_get_sanitize_triggers :212-220.
// No Odoo unit test covers the mixin directly; expected values are transcribed
// from the source. SQL execution is the caller's.

const provider = createFakeProvider();

describe('stripPhoneFormatting', () => {
  test('whitespace, backslashes, dots, slashes, parentheses and hyphens are removed', () => {
    expect(stripPhoneFormatting('+32 498/70.70-70')).toBe('+32498707070');
    expect(stripPhoneFormatting('(32) 498\\70 70')).toBe('324987070');
  });
});

describe('getPhoneMobileSearchFields', () => {
  test('only stored number fields are kept, plus phone_sanitized', () => {
    expect(
      getPhoneMobileSearchFields(['mobile', 'phone', 'email'], new Set(['phone', 'mobile'])),
    ).toEqual(['mobile', 'phone', 'phone_sanitized']);
  });

  test('a non-stored number field is skipped', () => {
    expect(getPhoneMobileSearchFields(['mobile', 'phone'], new Set(['phone']))).toEqual([
      'phone',
      'phone_sanitized',
    ]);
  });
});

describe('planPhoneMobileSearch', () => {
  const phoneFields = ['phone', 'phone_sanitized'];

  test('in recurses into equality plans', () => {
    expect(
      planPhoneMobileSearch({ operator: 'in', value: ['+32 470', '+32 471'], phoneFields }),
    ).toEqual({
      kind: 'or',
      plans: [
        {
          kind: 'sql',
          fields: phoneFields,
          sqlOperator: '=',
          terms: ['0032470', '+32470'],
        },
        {
          kind: 'sql',
          fields: phoneFields,
          sqlOperator: '=',
          terms: ['0032471', '+32471'],
        },
      ],
    });
  });

  test('negative operators are not implemented', () => {
    expect(planPhoneMobileSearch({ operator: '!=', value: '+32', phoneFields })).toEqual({
      kind: 'not-implemented',
    });
  });

  test('an empty value with equality searches empty fields', () => {
    expect(planPhoneMobileSearch({ operator: '=', value: '', phoneFields })).toEqual({
      kind: 'empty-fields',
      fields: phoneFields,
      negate: false,
    });
  });

  test('a true value negates the empty-fields search', () => {
    expect(planPhoneMobileSearch({ operator: '=', value: true, phoneFields })).toEqual({
      kind: 'empty-fields',
      fields: phoneFields,
      negate: true,
    });
  });

  test('a missing phone field is an error', () => {
    expect(planPhoneMobileSearch({ operator: '=', value: '+32', phoneFields: [] })).toEqual({
      kind: 'error',
      code: 'missing-fields',
    });
  });

  test('a short value is rejected when a minimum length is set', () => {
    expect(
      planPhoneMobileSearch({ operator: '=', value: '12', phoneFields, minLength: 3 }),
    ).toEqual({ kind: 'error', code: 'min-length' });
  });

  test('an international prefix searches both the 00 and the plus form', () => {
    expect(planPhoneMobileSearch({ operator: 'like', value: '+32 470', phoneFields })).toEqual({
      kind: 'sql',
      fields: phoneFields,
      sqlOperator: 'LIKE',
      terms: ['0032470%', '+32470%'],
    });
  });

  test('a national value is stripped and wrapped for like operators', () => {
    expect(planPhoneMobileSearch({ operator: 'ilike', value: '470 11 22', phoneFields })).toEqual({
      kind: 'sql',
      fields: phoneFields,
      sqlOperator: 'ILIKE',
      terms: ['%4701122%'],
    });
  });

  test('an unsupported operator is not implemented', () => {
    expect(planPhoneMobileSearch({ operator: 'child_of', value: '+32', phoneFields })).toEqual({
      kind: 'not-implemented',
    });
  });

  test('a false value returns the always-true domain', () => {
    expect(planPhoneMobileSearch({ operator: 'like', value: '', phoneFields })).toEqual({
      kind: 'true',
    });
  });
});

describe('computePhoneSanitized', () => {
  test('the first formattable number wins', () => {
    expect(computePhoneSanitized(['mobile', 'phone'], { mobile: null, phone: '+324701122' })).toBe(
      '+324701122',
    );
  });

  test('no formattable number is null', () => {
    expect(computePhoneSanitized(['mobile'], { mobile: null })).toBeNull();
  });
});

describe('computePhoneFormatted', () => {
  test('the sanitized number is displayed internationally', () => {
    expect(computePhoneFormatted('+32456998877', { code: 'BE', phoneCode: 32 }, provider)).toBe(
      '+32 456998877',
    );
  });

  test('an empty number stays empty', () => {
    expect(computePhoneFormatted(null, null, provider)).toBeNull();
  });
});

describe('computeBlacklisted', () => {
  test('a blacklisted sanitized number is the record phone', () => {
    expect(
      computeBlacklisted({
        phoneSanitized: '+324701122',
        blacklist: new Set(['+324701122']),
        numberFields: ['mobile', 'phone'],
        formattedByField: { mobile: '+324701122', phone: '+324701122' },
      }),
    ).toEqual({ phoneSanitizedBlacklisted: true, phoneBlacklisted: true });
  });

  test('the last number field decides phone_blacklisted', () => {
    // Odoo reassigns in the loop, so a matching mobile is overwritten by a
    // non-matching phone.
    expect(
      computeBlacklisted({
        phoneSanitized: '+324701122',
        blacklist: new Set(['+324701122']),
        numberFields: ['mobile', 'phone'],
        formattedByField: { mobile: '+324701122', phone: '+324709999' },
      }),
    ).toEqual({ phoneSanitizedBlacklisted: true, phoneBlacklisted: false });
  });

  test('a number outside the blacklist is not blacklisted', () => {
    expect(
      computeBlacklisted({
        phoneSanitized: '+324701122',
        blacklist: new Set(),
        numberFields: ['phone'],
        formattedByField: { phone: '+324701122' },
      }),
    ).toEqual({ phoneSanitizedBlacklisted: false, phoneBlacklisted: false });
  });
});

describe('planSearchSanitizedBlacklisted', () => {
  test('only in and not in are implemented', () => {
    expect(planSearchSanitizedBlacklisted('in')).toBe('in');
    expect(planSearchSanitizedBlacklisted('not in')).toBe('not-in');
    expect(planSearchSanitizedBlacklisted('=')).toBe('not-implemented');
  });
});

describe('checkPhoneField', () => {
  test('a char number field passes', () => {
    expect(checkPhoneField('res.partner', ['phone'], { phone: 'char' })).toEqual({ ok: true });
  });

  test('no number field fails', () => {
    expect(checkPhoneField('res.partner', [], {})).toEqual({
      ok: false,
      message: 'Invalid primary phone field on model res.partner',
    });
  });

  test('a non-char number field fails', () => {
    expect(checkPhoneField('res.partner', ['phone'], { phone: 'many2one' })).toEqual({
      ok: false,
      message: 'Invalid primary phone field on model res.partner',
    });
  });
});

describe('getSanitizeTriggers', () => {
  test('number fields, the country field and stored partner fields trigger', () => {
    expect(getSanitizeTriggers(['mobile', 'phone'], 'country_id', ['partner_id'])).toEqual([
      'mobile',
      'phone',
      'country_id',
      'partner_id',
    ]);
  });

  test('no number field means no trigger', () => {
    expect(getSanitizeTriggers([], 'country_id', ['partner_id'])).toEqual([]);
  });

  test('a model without country field omits it', () => {
    expect(getSanitizeTriggers(['phone'], null, [])).toEqual(['phone']);
  });
});
