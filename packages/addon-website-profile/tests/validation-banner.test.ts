import { describe, expect, test } from 'bun:test';

import {
  emailValidationBanners,
  myAccountRedirect,
  shouldSendValidationEmail,
  validationAlertClasses,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_profile/views/website_profile.xml:555-581
// and controllers/main.py:315-320.

const base = {
  isPublicUser: false,
  userEmail: 'user@example.com',
  validationEmailSent: false,
  validationEmailDone: false,
  karma: 0,
};

describe('emailValidationBanners (views:561-580)', () => {
  test('no email on a non-public user', () => {
    expect(emailValidationBanners({ ...base, userEmail: '' })).toEqual(['no-email']);
    expect(emailValidationBanners({ ...base, userEmail: null })).toEqual(['no-email']);
  });

  test('an unverified non-public user is asked to send the email', () => {
    expect(emailValidationBanners(base)).toEqual(['send-validation-email']);
    expect(emailValidationBanners({ ...base, isPublicUser: true })).toEqual([]);
    expect(emailValidationBanners({ ...base, karma: 3 })).toEqual([]);
    expect(emailValidationBanners({ ...base, validationEmailSent: true })).toEqual([
      'validation-email-sent',
    ]);
  });

  test('sent but not done', () => {
    expect(emailValidationBanners({ ...base, validationEmailSent: true })).toEqual([
      'validation-email-sent',
    ]);
  });

  test('done alone', () => {
    expect(
      emailValidationBanners({ ...base, validationEmailSent: true, validationEmailDone: true }),
    ).toEqual(['validation-email-done']);
  });

  test('done is a separate if: done without sent still shows the send banner', () => {
    expect(emailValidationBanners({ ...base, validationEmailDone: true })).toEqual([
      'send-validation-email',
      'validation-email-done',
    ]);
  });

  test('the public user hides the no-email and send banners but not the sent/done ones', () => {
    expect(
      emailValidationBanners({
        ...base,
        isPublicUser: true,
        userEmail: '',
        validationEmailSent: true,
      }),
    ).toEqual(['validation-email-sent']);
  });
});

describe('validationAlertClasses (views:556-557)', () => {
  test('falsy values fall back to the alert defaults', () => {
    expect(validationAlertClasses()).toEqual({
      sendAlertClasses: 'alert alert-danger alert-dismissible',
      doneAlertClasses: 'alert alert-success alert-dismissible',
    });
    expect(validationAlertClasses({ sendAlertClasses: '', doneAlertClasses: null })).toEqual({
      sendAlertClasses: 'alert alert-danger alert-dismissible',
      doneAlertClasses: 'alert alert-success alert-dismissible',
    });
    expect(
      validationAlertClasses({ sendAlertClasses: 'custom', doneAlertClasses: 'other' }),
    ).toEqual({ sendAlertClasses: 'custom', doneAlertClasses: 'other' });
  });
});

describe('myAccountRedirect (views:558)', () => {
  test('concatenates the redirect url', () => {
    expect(myAccountRedirect('/profile/user/1')).toBe('/my/account?redirect=/profile/user/1');
  });
});

describe('shouldSendValidationEmail (main.py:315-320)', () => {
  test('not for the website public user', () => {
    expect(shouldSendValidationEmail({ currentUserId: 2, websiteUserId: 1 })).toBe(true);
    expect(shouldSendValidationEmail({ currentUserId: 1, websiteUserId: 1 })).toBe(false);
  });
});
