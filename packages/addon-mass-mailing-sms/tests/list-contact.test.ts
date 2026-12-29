import { describe, expect, it } from 'bun:test';

import {
  contactsSmsContext,
  fromPartnersGetCreateVals,
  fromPartnersGetMatchUniqueFieldNames,
  mailingGetOptOutListSms,
  MAILING_LIST_SMS_SELECT_FIELDS,
  sendMailingSmsContext,
} from '../index';

describe('mailing list sms decisions', () => {
  it('computes opt-out list as opted-out contacts not opted-in elsewhere', () => {
    const result = mailingGetOptOutListSms([
      { contactId: 1n, optOut: true },
      { contactId: 2n, optOut: true },
      { contactId: 2n, optOut: false },
      { contactId: 3n, optOut: false },
    ]);
    expect(result.sort((a, b) => Number(a - b))).toEqual([1n]);
  });

  it('adds sms contact filter context and send action context', () => {
    expect(contactsSmsContext({ a: 1 })).toEqual({ a: 1, searchDefaultFilterValidSmsRecipient: 1 });
    expect(sendMailingSmsContext({ contactListIds: [5, 6], mailingModelId: 99 })).toEqual({
      defaultContactListIds: [5, 6],
      defaultModelId: 99,
      defaultMailingType: 'sms',
    });
  });

  it('exports sms select fields', () => {
    expect(MAILING_LIST_SMS_SELECT_FIELDS).toEqual(['phone_sanitized', 'mobile']);
  });
});

describe('mailing contact partner mapping', () => {
  it('adds phone_sanitized to unique match fields', () => {
    expect(fromPartnersGetMatchUniqueFieldNames(['email_normalized'])).toEqual([
      'email_normalized',
      'phone_sanitized',
    ]);
  });

  it('copies partner phone into mobile', () => {
    expect(fromPartnersGetCreateVals({ name: 'Bob' }, { phone: '+32456000000' })).toEqual({
      name: 'Bob',
      mobile: '+32456000000',
    });
  });
});
