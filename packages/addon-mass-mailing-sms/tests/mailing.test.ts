import { describe, expect, it } from 'bun:test';

import {
  AB_TESTING_SMS_WINNER_SELECTIONS,
  applySmsDefaultKeepArchives,
  canBeMailingTemplate,
  computeBodyPlaintext,
  computeMediumId,
  computeSmsIapFailureFlags,
  DEFAULT_AB_TESTING_SMS_WINNER_SELECTION,
  getDefaultAbTestingCampaignValues,
  getPrettyMailingType,
  getSmsLinkReplacementsPlaceholders,
  isSmsAbTestingSibling,
  normalizeSmsSubjectOnCreate,
  prepareSmsStatisticsEmailValues,
  shouldSetDefaultSmsSource,
} from '../index';

describe('mailing defaults and computes', () => {
  it('default_get forces keep_archives for sms mailings', () => {
    expect(applySmsDefaultKeepArchives({ mailingType: 'sms', keepArchives: false })).toEqual({
      mailingType: 'sms',
      keepArchives: true,
    });
    expect(applySmsDefaultKeepArchives({ mailingType: 'mail', keepArchives: false })).toEqual({
      mailingType: 'mail',
      keepArchives: false,
    });
  });

  it('compute_body_plaintext uses sms template body for sms mailings', () => {
    expect(
      computeBodyPlaintext({
        mailingType: 'sms',
        smsTemplateBody: 'Dear {{ object.display_name }} this is an SMS.',
        currentBodyPlaintext: 'old',
      }),
    ).toBe('Dear {{ object.display_name }} this is an SMS.');
    expect(
      computeBodyPlaintext({
        mailingType: 'mail',
        smsTemplateBody: 'tpl',
        currentBodyPlaintext: 'keep',
      }),
    ).toBe('keep');
  });

  it('compute_sms_has_iap_failure flags insufficient credit and unregistered account', () => {
    expect(computeSmsIapFailureFlags(['sms_credit'])).toEqual({
      smsHasInsufficientCredit: true,
      smsHasUnregisteredAccount: false,
    });
    expect(computeSmsIapFailureFlags(['sms_acc'])).toEqual({
      smsHasInsufficientCredit: false,
      smsHasUnregisteredAccount: true,
    });
    expect(computeSmsIapFailureFlags(['sms_server', 'sms_acc', 'sms_credit'])).toEqual({
      smsHasInsufficientCredit: true,
      smsHasUnregisteredAccount: true,
    });
    expect(computeSmsIapFailureFlags([])).toEqual({
      smsHasInsufficientCredit: false,
      smsHasUnregisteredAccount: false,
    });
  });

  it('create uses sms_subject as subject for sms mailings', () => {
    expect(
      normalizeSmsSubjectOnCreate({ mailingType: 'sms', smsSubject: 'Title', subject: 'ignored' }),
    ).toEqual({
      mailingType: 'sms',
      smsSubject: 'Title',
      subject: 'Title',
    });
    expect(
      normalizeSmsSubjectOnCreate({ mailingType: 'mail', smsSubject: 'Title', subject: 'Sub' }),
    ).toEqual({
      mailingType: 'mail',
      smsSubject: 'Title',
      subject: 'Sub',
    });
  });

  it('pretty mailing type is only specialized for sms', () => {
    expect(getPrettyMailingType('sms')).toBe('SMS Text Message');
    expect(getPrettyMailingType('mail')).toBeNull();
  });
});

describe('get_sms_link_replacements_placeholders', () => {
  it('matches Odoo test_mailing_get_sms_link_replacements_placeholders shape', () => {
    const baseUrl = 'https://example.odoo.com';
    const placeholders = getSmsLinkReplacementsPlaceholders({
      baseUrl,
      mailingId: 42,
      maxSmsId: null,
      maxCode: null,
      traceCodeSize: 3,
      linkTrackerMinCodeLength: 3,
      nextMailingId: 43,
    });
    expect(placeholders).toEqual({
      link: 'https://example.odoo.com/r/xxx/s/xxxxx',
      unsubscribe: '\nSTOP SMS: https://example.odoo.com/sms/xx/xxx',
    });
  });

  it('uses next mailing id when mailing is unsaved and expands code/sms lengths', () => {
    const placeholders = getSmsLinkReplacementsPlaceholders({
      baseUrl: 'https://example.odoo.com',
      mailingId: null,
      maxSmsId: 123456,
      maxCode: 'abc',
      traceCodeSize: 3,
      linkTrackerMinCodeLength: 3,
      nextMailingId: 99,
    });
    expect(placeholders.link).toBe('https://example.odoo.com/r/xxxx/s/xxxxxx');
    expect(placeholders.unsubscribe).toBe('\nSTOP SMS: https://example.odoo.com/sms/xx/xxx');
  });
});

describe('medium/source and template constraints', () => {
  it('computes medium defaults by mailing type', () => {
    expect(
      computeMediumId({
        mailingType: 'sms',
        currentMediumXmlId: 'utm.utm_medium_email',
        emailMediumXmlId: 'utm.utm_medium_email',
        smsMediumXmlId: 'mass_mailing_sms.utm_medium_sms',
      }),
    ).toBe('sms');
    expect(
      computeMediumId({
        mailingType: 'mail',
        currentMediumXmlId: 'mass_mailing_sms.utm_medium_sms',
        emailMediumXmlId: 'utm.utm_medium_email',
        smsMediumXmlId: 'mass_mailing_sms.utm_medium_sms',
      }),
    ).toBe('email');
    expect(
      computeMediumId({
        mailingType: 'sms',
        currentMediumXmlId: 'custom.medium',
        emailMediumXmlId: 'utm.utm_medium_email',
        smsMediumXmlId: 'mass_mailing_sms.utm_medium_sms',
      }),
    ).toBeNull();
  });

  it('sets default sms source only for sms mailings without source', () => {
    expect(shouldSetDefaultSmsSource({ mailingType: 'sms', hasSource: false })).toBe(true);
    expect(shouldSetDefaultSmsSource({ mailingType: 'sms', hasSource: true })).toBe(false);
    expect(shouldSetDefaultSmsSource({ mailingType: 'mail', hasSource: false })).toBe(false);
  });

  it('only mail mailings can be templates', () => {
    expect(canBeMailingTemplate('mail')).toBe(true);
    expect(canBeMailingTemplate('sms')).toBe(false);
  });
});

describe('ab testing and statistics', () => {
  it('exposes sms winner selections', () => {
    expect(AB_TESTING_SMS_WINNER_SELECTIONS).toEqual(['manual', 'clicks_ratio']);
    expect(DEFAULT_AB_TESTING_SMS_WINNER_SELECTION).toBe('clicks_ratio');
  });

  it('builds default ab testing campaign values for sms', () => {
    expect(
      getDefaultAbTestingCampaignValues({
        mailingType: 'sms',
        smsSubject: 'Promo',
        abTestingSmsWinnerSelection: 'clicks_ratio',
        mailingId: 7,
      }),
    ).toEqual({
      abTestingSmsWinnerSelection: 'clicks_ratio',
      mailingSmsIds: [7],
      name: 'A/B Test: Promo',
    });
    expect(
      getDefaultAbTestingCampaignValues({
        mailingType: 'mail',
        smsSubject: 'Promo',
        abTestingSmsWinnerSelection: 'manual',
        mailingId: 7,
      }),
    ).toBeNull();
  });

  it('detects sms ab testing siblings', () => {
    expect(isSmsAbTestingSibling({ mailingType: 'sms', abTestingEnabled: true })).toBe(true);
    expect(isSmsAbTestingSibling({ mailingType: 'sms', abTestingEnabled: false })).toBe(false);
    expect(isSmsAbTestingSibling({ mailingType: 'mail', abTestingEnabled: true })).toBe(false);
  });

  it('prepares sms statistics email values', () => {
    expect(
      prepareSmsStatisticsEmailValues({
        mailingType: 'sms',
        subject: 'Test',
        expected: 10,
        receivedRatio: 80,
        delivered: 8,
        clicksRatio: 20,
        clicked: 2,
        bouncedRatio: 10,
        bounced: 1,
      }),
    ).toEqual({
      title: '24H Stats of SMS Text Message "Test"',
      kpiFullname: 'Report for 10 SMS Text Message Sent',
      kpiCol1: { value: '80%', colSubtitle: 'RECEIVED (8)' },
      kpiCol2: { value: '20%', colSubtitle: 'CLICKED (2)' },
      kpiCol3: { value: '10%', colSubtitle: 'BOUNCED (1)' },
    });
    expect(
      prepareSmsStatisticsEmailValues({
        mailingType: 'mail',
        subject: 'x',
        expected: 1,
        receivedRatio: 0,
        delivered: 0,
        clicksRatio: 0,
        clicked: 0,
        bouncedRatio: 0,
        bounced: 0,
      }),
    ).toBeNull();
  });
});
