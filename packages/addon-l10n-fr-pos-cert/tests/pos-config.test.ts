import { expect, test } from 'bun:test';
import {
  FRENCH_POS_COUNTRY_CODES,
  PosCertError,
  canCancelClosing,
  canEditPayment,
  checkFrenchPosCountry,
  isFrenchPosCountry,
  missingCountryAlert,
  openFrontendPlan,
  openUiDecision,
  sessionIsOutdated,
  sessionLimitDate,
} from '../index';

test('the frontend French list has the nine addon codes', () => {
  expect(FRENCH_POS_COUNTRY_CODES).toEqual(['FR', 'MF', 'MQ', 'NC', 'PF', 'RE', 'GF', 'GP', 'TF']);
  for (const code of FRENCH_POS_COUNTRY_CODES) expect(isFrenchPosCountry(code)).toBe(true);
});

test('codes outside the frontend list are not French there', () => {
  // l10n_fr's company list also has BL, PM, YT and WF; the POS list does not.
  for (const code of ['BL', 'PM', 'YT', 'WF', 'DE']) expect(isFrenchPosCountry(code)).toBe(false);
  expect(isFrenchPosCountry(null)).toBe(false);
  expect(isFrenchPosCountry(undefined)).toBe(false);
});

test('no country gives the missing-country alert', () => {
  expect(checkFrenchPosCountry(null)).toEqual({ isFrench: false, missingCountry: true });
  expect(checkFrenchPosCountry(undefined)).toEqual({ isFrench: false, missingCountry: true });
  expect(checkFrenchPosCountry('FR')).toEqual({ isFrench: true, missingCountry: false });
  expect(checkFrenchPosCountry('DE')).toEqual({ isFrench: false, missingCountry: false });
  expect(missingCountryAlert('ACME')).toEqual({
    title: 'Missing Country',
    body: "The company ACME doesn't have a country set.",
  });
});

test('payment editing is refused in a French POS and keeps the base answer elsewhere', () => {
  expect(canEditPayment(true, true)).toBe(false);
  expect(canEditPayment(true, false)).toBe(false);
  expect(canEditPayment(false, true)).toBe(true);
  expect(canEditPayment(false, false)).toBe(false);
});

test('the session limit is one calendar day later', () => {
  const start = new Date(2024, 0, 1, 12, 0, 0);
  expect(sessionLimitDate(start).getTime()).toBe(new Date(2024, 0, 2, 12, 0, 0).getTime());
  expect(start.getTime()).toBe(new Date(2024, 0, 1, 12, 0, 0).getTime());
});

test('a French session is outdated strictly after its limit', () => {
  const startAt = new Date(2024, 0, 1, 12, 0, 0);
  expect(
    sessionIsOutdated({ isFrench: true, startAt, now: new Date(2024, 0, 2, 11, 59, 59) }),
  ).toBe(false);
  expect(sessionIsOutdated({ isFrench: true, startAt, now: new Date(2024, 0, 2, 12, 0, 0) })).toBe(
    false,
  );
  expect(sessionIsOutdated({ isFrench: true, startAt, now: new Date(2024, 0, 2, 12, 0, 1) })).toBe(
    true,
  );
  expect(sessionIsOutdated({ isFrench: false, startAt, now: new Date(2024, 0, 5) })).toBe(false);
  expect(sessionIsOutdated({ isFrench: true, startAt: null, now: new Date(2024, 0, 5) })).toBe(
    false,
  );
});

test('an outdated session cannot cancel the closing popup', () => {
  expect(canCancelClosing(true, false)).toBe(true);
  expect(canCancelClosing(true, true)).toBe(false);
  expect(canCancelClosing(false, false)).toBe(false);
});

test('open_ui requires a country and checks a current session timing', () => {
  expect(
    openUiDecision({ countryCode: 'FR', accountingUnalterable: true, hasCurrentSession: true }),
  ).toEqual({ checkSessionTiming: true });
  expect(
    openUiDecision({ countryCode: 'FR', accountingUnalterable: true, hasCurrentSession: false }),
  ).toEqual({ checkSessionTiming: false });
  expect(
    openUiDecision({ countryCode: 'FR', accountingUnalterable: false, hasCurrentSession: true }),
  ).toEqual({ checkSessionTiming: false });
  try {
    openUiDecision({ countryCode: null, accountingUnalterable: true, hasCurrentSession: true });
    throw new Error('expected a PosCertError');
  } catch (error) {
    expect(error).toBeInstanceOf(PosCertError);
    expect((error as PosCertError).code).toBe('company_country_missing');
    expect((error as PosCertError).message).toBe(
      'You have to set a country in your company setting.',
    );
  }
});

test('opening the frontend checks every French session and stamps opening ones', () => {
  expect(
    openFrontendPlan([
      { id: 1, accountingUnalterable: true, state: 'opening_control' },
      { id: 2, accountingUnalterable: true, state: 'opened' },
      { id: 3, accountingUnalterable: false, state: 'opening_control' },
    ]),
  ).toEqual({ timingCheckSessionIds: [1, 2], startAtSessionIds: [1] });
});
