describe('formatPythonInteger (int f-string)', () => {
  test('large integers keep full decimal digits', () => {
    // String(1e21) is "1e+21"; Python's f"{int(1e21)}" is the full digits.
    expect(formatPythonInteger(1e21)).toBe('1000000000000000000000');
    expect(formatPythonInteger(2.9)).toBe('2');
  });
});

import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_IAP_ENDPOINT,
  IAP_TOKEN_INVALID_MESSAGE,
  NO_SERVICE_MESSAGE,
  ROTATE_TOKEN_BUSY_MESSAGE,
  ROTATE_TOKEN_UNEXPECTED_MESSAGE,
  TEST_CREDITS_URL,
  WARNING_THRESHOLD_NEGATIVE_MESSAGE,
  checkRotateTokenResponse,
  computeAccountDomain,
  computeAccountInfo,
  computeAccountInformationParams,
  computeBalance,
  computeConfigAccountUrl,
  computeCreatedAccountName,
  computeIsBalanceBelowWarningThreshold,
  computeNeutralizedAccountToken,
  computeWarningAlertPayload,
  formatPythonInteger,
  hashIapToken,
  isCreditsUrlTestMode,
  matchAccountsByToken,
  resolveCredit,
  selectIapAccount,
  shouldUpdateWarningAlerts,
  validateWarningAlerts,
  warningRecipientsWithoutEmailMessage,
} from '../index';

// Odoo source: odoo-old/addons/iap/models/iap_account.py (pinned
// 67611077d3ee). Odoo cases: addons/iap/tests/test_iap.py.

describe('computeBalance', () => {
  // iap_account.py:56-60 (_compute_balance)
  test('integer balances round to an int without decimals', () => {
    expect(computeBalance({ balanceAmount: 12.7, integerBalance: true, unitName: 'credits' })).toBe(
      '13 credits',
    );
    expect(computeBalance({ balanceAmount: 2.5, integerBalance: true, unitName: 'SMS' })).toBe(
      '2 SMS',
    );
  });

  test('non-integer balances keep 4 decimals and a float', () => {
    expect(
      computeBalance({ balanceAmount: 1.23456, integerBalance: false, unitName: 'credits' }),
    ).toBe('1.2346 credits');
    expect(computeBalance({ balanceAmount: 1, integerBalance: false, unitName: 'credits' })).toBe(
      '1.0 credits',
    );
  });

  test('a missing unit name leaves the separating space', () => {
    expect(computeBalance({ balanceAmount: 3, integerBalance: true, unitName: null })).toBe('3 ');
  });
});

describe('computeIsBalanceBelowWarningThreshold', () => {
  // iap_account.py:62-65
  test('the threshold is inclusive', () => {
    expect(computeIsBalanceBelowWarningThreshold(1, 1)).toBe(true);
    expect(computeIsBalanceBelowWarningThreshold(1.01, 1)).toBe(false);
  });
});

describe('validateWarningAlerts', () => {
  // iap_account.py:67-77
  test('a negative threshold is reported first', () => {
    expect(validateWarningAlerts(-1, [{ name: 'A', email: null }])).toBe(
      WARNING_THRESHOLD_NEGATIVE_MESSAGE,
    );
  });

  test('recipients without email are joined by name', () => {
    expect(
      validateWarningAlerts(0, [
        { name: 'A', email: 'a@example.com' },
        { name: 'B', email: '' },
        { name: 'C', email: null },
      ]),
    ).toBe(warningRecipientsWithoutEmailMessage(['B', 'C']));
    expect(warningRecipientsWithoutEmailMessage(['B', 'C'])).toBe(
      "One of the email alert recipients doesn't have an email address set. Users: B,C",
    );
  });

  test('valid settings return null', () => {
    expect(validateWarningAlerts(0, [{ name: 'A', email: 'a@example.com' }])).toBeNull();
  });
});

describe('account values', () => {
  // iap_account.py:22 (DEFAULT_ENDPOINT)
  test('the default endpoint is the IAP server', () => {
    expect(DEFAULT_IAP_ENDPOINT).toBe('https://iap.odoo.com');
  });

  // iap_account.py:209-215 (_get_account_info)
  test('server information maps to account values', () => {
    expect(
      computeAccountInfo({ balance: 12, warning_threshold: 1, registered: 'registered' }),
    ).toEqual({
      balanceAmount: 12,
      warningThreshold: 1,
      state: 'registered',
      serviceLocked: true,
    });
  });

  // iap_account.py:217-228 (create); Odoo case
  // addons/iap/tests/test_iap.py::test_internal_user_creates_account
  test('an empty name falls back to the service name', () => {
    expect(computeCreatedAccountName('', 'Random Service')).toBe('Random Service');
    expect(computeCreatedAccountName(null, 'Random Service')).toBe('Random Service');
    expect(computeCreatedAccountName('Given', 'Random Service')).toBe('Given');
  });

  test('a neutralized database disables the token and keeps the base', () => {
    expect(computeNeutralizedAccountToken('abc+disabled')).toBe('abc+disabled');
    expect(computeNeutralizedAccountToken('abc')).toBe('abc+disabled');
    expect(computeNeutralizedAccountToken('abc+other')).toBe('abc+disabled');
  });
});

describe('hashIapToken', () => {
  // iap_account.py:308-314 (_hash_iap_token)
  test('the suffix is disregarded before hashing', () => {
    expect(hashIapToken('abc')).toBe('a9993e364706816aba3e25717850c26c9cd0d89d');
    expect(hashIapToken('abc+disabled')).toBe('a9993e364706816aba3e25717850c26c9cd0d89d');
  });

  test('an empty key returns null instead of raising', () => {
    expect(hashIapToken('')).toBeNull();
    expect(hashIapToken('+suffix')).toBeNull();
    expect(hashIapToken(null)).toBeNull();
    expect(IAP_TOKEN_INVALID_MESSAGE).toBe('The IAP token provided is invalid or empty.');
  });
});

describe('account lookup', () => {
  // iap_account.py:230-237 (get domain)
  test('the domain filters service and companies', () => {
    expect(computeAccountDomain('sms', [1, 2])).toEqual([
      ['service_name', '=', 'sms'],
      '|',
      ['company_ids', 'in', [1, 2]],
      ['company_ids', '=', false],
    ]);
    expect(NO_SERVICE_MESSAGE).toBe('No service exists with the provided technical name');
  });

  // iap_account.py:278-281 (get preference)
  test('an account with a company wins, otherwise the first', () => {
    const first = { id: 2, companyIds: [] as number[] };
    const withCompany = { id: 1, companyIds: [1] };
    expect(selectIapAccount([first, withCompany])).toBe(withCompany);
    expect(selectIapAccount([first])).toBe(first);
    expect(selectIapAccount([])).toBeNull();
  });
});

describe('credits', () => {
  // iap_account.py:287-291 (get_credits_url test mode)
  test('test mode short-circuits the credits url', () => {
    expect(isCreditsUrlTestMode(true, false)).toBe(true);
    expect(isCreditsUrlTestMode(false, true)).toBe(true);
    expect(isCreditsUrlTestMode(false, false)).toBe(false);
    expect(TEST_CREDITS_URL).toBe('test_url');
  });

  // iap_account.py:351-362 (get_config_account_url)
  test('the config account url needs the group and takes an optional account', () => {
    expect(computeConfigAccountUrl({ hasGroup: false, accountId: 4, menuId: 9 })).toBeNull();
    expect(computeConfigAccountUrl({ hasGroup: true, accountId: 4, menuId: 9 })).toBe(
      '/odoo/action-iap.iap_account_action/4?menu_id=9',
    );
    expect(computeConfigAccountUrl({ hasGroup: true, accountId: null, menuId: 9 })).toBe(
      '/odoo/action-iap.iap_account_action?menu_id=9',
    );
  });

  // iap_account.py:364-384 (get_credits)
  test('a missing account is 0 and a failed call is -1', () => {
    expect(resolveCredit({ hasAccount: false })).toBe(0);
    expect(resolveCredit({ hasAccount: true, failed: true })).toBe(-1);
    expect(resolveCredit({ hasAccount: true, rpcValue: 7 })).toBe(7);
  });
});

describe('server synchronization', () => {
  // iap_account.py:136-141 (write)
  test('warning alerts sync only on the two fields without the disable context', () => {
    expect(shouldUpdateWarningAlerts({ warning_threshold: 1 }, false)).toBe(true);
    expect(shouldUpdateWarningAlerts({ warning_user_ids: [1] }, false)).toBe(true);
    expect(shouldUpdateWarningAlerts({ name: 'x' }, false)).toBe(false);
    expect(shouldUpdateWarningAlerts({ warning_threshold: 1 }, true)).toBe(false);
  });

  // iap_account.py:145-153 (write payload)
  test('the warning payload keeps emails and falls back for the language', () => {
    expect(
      computeWarningAlertPayload(
        'tok',
        1,
        [
          { email: 'a@example.com', lang: 'fr_FR' },
          { email: '', lang: null },
        ],
        'en_US',
      ),
    ).toEqual({
      account_token: 'tok',
      warning_threshold: 1,
      warning_emails: [
        { email: 'a@example.com', lang_code: 'fr_FR' },
        { email: false, lang_code: 'en_US' },
      ],
    });
  });

  // iap_account.py:105-113,129-132 (action_rotate_token)
  test('rotate token responses are checked for errors and an empty token', () => {
    expect(checkRotateTokenResponse({ error: 'x' })).toBe(ROTATE_TOKEN_UNEXPECTED_MESSAGE);
    expect(checkRotateTokenResponse({ new_account_token: '' })).toBe(
      ROTATE_TOKEN_UNEXPECTED_MESSAGE,
    );
    expect(checkRotateTokenResponse({ new_account_token: 'new' })).toBeNull();
    expect(ROTATE_TOKEN_BUSY_MESSAGE).toBe(
      'Unable to rotate token, another process is busy. Please try later.',
    );
  });

  // iap_account.py:167-173 (_get_account_information_from_iap params)
  test('account information params skip accounts without a service', () => {
    expect(
      computeAccountInformationParams(
        [
          { token: 'a', serviceName: 'sms' },
          { token: 'b', serviceName: null },
        ],
        'db-uuid',
      ),
    ).toEqual({
      iap_accounts: [{ token: 'a', service: 'sms' }],
      dbuuid: 'db-uuid',
    });
  });

  // iap_account.py:185-188 (token matching)
  test('accounts are matched by token with compare_digest semantics', () => {
    const accounts = [
      { id: 1, token: 'abc' },
      { id: 2, token: 'abd' },
    ];
    expect(matchAccountsByToken(accounts, 'abc')).toEqual([{ id: 1, token: 'abc' }]);
    expect(matchAccountsByToken(accounts, 'ab')).toEqual([]);
  });
});
