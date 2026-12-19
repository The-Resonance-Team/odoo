import { describe, expect, test } from 'bun:test';

import { planCertificationUrls } from '../index';
import type { CertificationUrlSlide } from '../index';

// Odoo 20 source: odoo-old/addons/website_slides_survey/models/slide_slide.py
//   _generate_certification_url :132-171
// Odoo test: odoo-old/addons/website_slides_survey/tests/test_course_certification_failure.py
// The creates and the URL of a created answer stay in the caller.

const PARTNER = 99n;

function slide(values: Partial<CertificationUrlSlide> & { id: bigint }): CertificationUrlSlide {
  return {
    slideCategory: 'certification',
    surveyId: 10n,
    isMember: true,
    membership: null,
    ...values,
  };
}

function tokenGenerator(): () => string {
  let next = 0;
  return () => `token-${(next += 1)}`;
}

describe('planCertificationUrls (_generate_certification_url, :132-171)', () => {
  test('only certification slides with a survey are handled', () => {
    expect(
      planCertificationUrls({
        slides: [slide({ id: 1n, slideCategory: 'article' }), slide({ id: 2n, surveyId: null })],
        partnerId: PARTNER,
        generateInviteToken: tokenGenerator(),
      }),
    ).toEqual({ urls: new Map(), creates: [] });
  });

  test('a member reuses the latest attempt of their membership', () => {
    const older = new Date('2026-01-01T10:00:00Z');
    const newer = new Date('2026-01-02T10:00:00Z');
    const plan = planCertificationUrls({
      slides: [
        slide({
          id: 1n,
          membership: {
            id: 50n,
            userInputs: [
              { id: 501n, createDate: older, startUrl: '/survey/start/a?answer_token=1' },
              { id: 502n, createDate: newer, startUrl: '/survey/start/a?answer_token=2' },
              { id: 503n, createDate: older, startUrl: '/survey/start/a?answer_token=3' },
            ],
          },
        }),
      ],
      partnerId: PARTNER,
      generateInviteToken: tokenGenerator(),
    });
    expect(plan.urls.get(1n)).toBe('/survey/start/a?answer_token=2');
    expect(plan.creates).toEqual([]);
  });

  test('equal create dates keep the first attempt, like the stable reverse sort', () => {
    const date = new Date('2026-01-01T10:00:00Z');
    const plan = planCertificationUrls({
      slides: [
        slide({
          id: 1n,
          membership: {
            id: 50n,
            userInputs: [
              { id: 501n, createDate: date, startUrl: '/first' },
              { id: 502n, createDate: date, startUrl: '/second' },
            ],
          },
        }),
      ],
      partnerId: PARTNER,
      generateInviteToken: tokenGenerator(),
    });
    expect(plan.urls.get(1n)).toBe('/first');
  });

  test('a member without attempts gets a new answer with the membership and a token', () => {
    const plan = planCertificationUrls({
      slides: [slide({ id: 1n, membership: { id: 50n, userInputs: [] } })],
      partnerId: PARTNER,
      generateInviteToken: tokenGenerator(),
    });
    expect(plan.urls.size).toBe(0);
    expect(plan.creates).toEqual([
      {
        slideId: 1n,
        surveyId: 10n,
        partnerId: PARTNER,
        checkAttempts: false,
        slidePartnerId: 50n,
        testEntry: false,
        inviteToken: 'token-1',
      },
    ]);
  });

  test('a member without a membership still creates an answer, without a slide partner', () => {
    const plan = planCertificationUrls({
      slides: [slide({ id: 1n })],
      partnerId: PARTNER,
      generateInviteToken: tokenGenerator(),
    });
    expect(plan.creates[0].slidePartnerId).toBeNull();
    expect(plan.creates[0].testEntry).toBe(false);
    expect(plan.creates[0].inviteToken).toBe('token-1');
  });

  test('a non-member gets a test answer and no invite token', () => {
    let calls = 0;
    const plan = planCertificationUrls({
      slides: [slide({ id: 1n, isMember: false })],
      partnerId: PARTNER,
      generateInviteToken: () => {
        calls += 1;
        return 'token';
      },
    });
    expect(calls).toBe(0);
    expect(plan.creates).toEqual([
      {
        slideId: 1n,
        surveyId: 10n,
        partnerId: PARTNER,
        checkAttempts: false,
        slidePartnerId: null,
        testEntry: true,
        inviteToken: null,
      },
    ]);
  });

  test('the plan keeps the slide order', () => {
    const plan = planCertificationUrls({
      slides: [
        slide({
          id: 2n,
          membership: {
            id: 51n,
            userInputs: [
              { id: 511n, createDate: new Date('2026-01-01T00:00:00Z'), startUrl: '/two' },
            ],
          },
        }),
        slide({ id: 1n, membership: { id: 50n, userInputs: [] } }),
        slide({ id: 3n, isMember: false }),
      ],
      partnerId: PARTNER,
      generateInviteToken: tokenGenerator(),
    });
    expect([...plan.urls.keys()]).toEqual([2n]);
    expect(plan.creates.map((create) => create.slideId)).toEqual([1n, 3n]);
  });
});
