import { describe, expect, test } from 'bun:test';

import {
  checkResetPasswordLinkAccess,
  missingEmailMessage,
  resetPasswordActionGate,
  resetPasswordMailErrorMessage,
  resetPasswordNotificationMessage,
  resetPasswordSignupType,
  resetPasswordTemplateKind,
  resolveResetPasswordTarget,
} from '../index';

// Source: odoo-old/addons/auth_signup/models/res_users.py:140-267
// (Odoo 20 @ 67611077d3ee).

describe('resolveResetPasswordTarget (res_users.py:140-151)', () => {
  test('the login search wins when it finds users', () => {
    expect(resolveResetPasswordTarget({ loginMatches: [1], emailMatches: [2, 3] })).toEqual({
      kind: 'user',
      userId: 1,
    });
  });

  test('the email search is the fallback', () => {
    expect(resolveResetPasswordTarget({ loginMatches: [], emailMatches: [2] })).toEqual({
      kind: 'user',
      userId: 2,
    });
  });

  test('no match is an error', () => {
    expect(resolveResetPasswordTarget({ loginMatches: [], emailMatches: [] })).toEqual({
      kind: 'error',
      message: 'No account found for this login',
    });
  });

  test('several matches are an error', () => {
    expect(resolveResetPasswordTarget({ loginMatches: [1, 2], emailMatches: [] })).toEqual({
      kind: 'error',
      message: 'Multiple accounts found for this login',
    });
    expect(resolveResetPasswordTarget({ loginMatches: [], emailMatches: [1, 2] })).toEqual({
      kind: 'error',
      message: 'Multiple accounts found for this login',
    });
  });
});

describe('resetPasswordSignupType (res_users.py:153-163)', () => {
  test('create_user selects the signup mail, otherwise reset', () => {
    expect(resetPasswordSignupType(true)).toBe('signup');
    expect(resetPasswordSignupType(false)).toBe('reset');
  });
});

describe('resetPasswordMailErrorMessage (res_users.py:153-163)', () => {
  test('only a connection refused gets the mail-server message', () => {
    expect(resetPasswordMailErrorMessage(true)).toBe(
      'Could not contact the mail server, please check your outgoing email server configuration',
    );
    expect(resetPasswordMailErrorMessage(false)).toBe(
      'There was an error when trying to deliver your Email, please check your configuration',
    );
  });
});

describe('checkResetPasswordLinkAccess (res_users.py:165-177)', () => {
  test('the admin check comes first', () => {
    expect(checkResetPasswordLinkAccess({ isAdmin: false, isSelf: true, active: false })).toBe(
      'Only administrators can generate reset password link.',
    );
  });

  test('then the self check, then the archived check', () => {
    expect(checkResetPasswordLinkAccess({ isAdmin: true, isSelf: true, active: false })).toBe(
      'You cannot perform this action on your own user.',
    );
    expect(checkResetPasswordLinkAccess({ isAdmin: true, isSelf: false, active: false })).toBe(
      'You cannot perform this action on an archived user.',
    );
    expect(checkResetPasswordLinkAccess({ isAdmin: true, isSelf: false, active: true })).toBeNull();
  });
});

describe('resetPasswordActionGate (res_users.py:179-267)', () => {
  test('install and import mode skip, even for archived users', () => {
    expect(resetPasswordActionGate({ installMode: true, hasArchivedUser: true })).toEqual({
      kind: 'skip',
    });
    expect(resetPasswordActionGate({ importFile: true })).toEqual({ kind: 'skip' });
  });

  test('an archived user is refused', () => {
    expect(resetPasswordActionGate({ hasArchivedUser: true })).toEqual({
      kind: 'error',
      message: 'You cannot perform this action on an archived user.',
    });
  });

  test('otherwise the action proceeds', () => {
    expect(resetPasswordActionGate({})).toEqual({ kind: 'proceed' });
  });
});

describe('resetPasswordTemplateKind (res_users.py:188-200)', () => {
  test('only account creation picks a template', () => {
    expect(resetPasswordTemplateKind({ createUser: false, isInternal: true })).toBeNull();
    expect(resetPasswordTemplateKind({ createUser: true, isInternal: true })).toBe('internal');
    expect(resetPasswordTemplateKind({ createUser: true, isInternal: false })).toBe('portal');
  });
});

describe('reset password messages (res_users.py:205-267)', () => {
  test('a user without email is named in the error', () => {
    expect(missingEmailMessage('Marc Demo')).toBe(
      'Cannot send email: user Marc Demo has no email address.',
    );
  });

  test('the notification depends on the signup type', () => {
    expect(resetPasswordNotificationMessage('reset')).toBe(
      'A reset password link was sent by email',
    );
    expect(resetPasswordNotificationMessage('signup')).toBe('Sign-up link sent by email!');
  });
});
