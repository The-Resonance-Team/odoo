import { describe, expect, it } from 'bun:test';

import { MASS_MAILING_SMS_UTM_REFS } from '../index';

describe('mass mailing sms utm refs', () => {
  it('exports the two SMS UTM refs added by the addon', () => {
    expect(MASS_MAILING_SMS_UTM_REFS).toEqual({
      'mass_mailing_sms.utm_medium_sms': ['SMS', 'utm.medium'],
      'mass_mailing_sms.utm_source_mass_sms': ['Mass SMS', 'utm.source'],
    });
  });
});
