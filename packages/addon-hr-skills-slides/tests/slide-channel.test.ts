import { describe, expect, test } from 'bun:test';

import {
  computeLeftCourseMessage,
  computeSubscribedCourseMessage,
  planLeftCourseMessages,
  planSubscribedCourseMessages,
  selectPartnerChatterEmployeeIds,
} from '../index';
import type { ChatterPartner } from '../index';

// Odoo 20 source: odoo-old/addons/hr_skills_slides/models/slide_channel.py
//   _action_add_members :70-86, _remove_membership :88-101,
//   _message_employee_chatter :103-110.
// Odoo case: odoo-old/addons/hr_skills_slides/tests/test_hr_skills_slides.py
//   test_no_duplicate_subscribe_message_on_reenroll :59-99.
// message_post and the searches stay in the caller.

const CHANNEL = { channelId: 1n, name: 'Test Channel 1', url: 'https://x.test/c/1' };

function partner(values: Partial<ChatterPartner> & { partnerId: bigint }): ChatterPartner {
  return { companyId: null, users: [], ...values };
}

describe('selectPartnerChatterEmployeeIds (_message_employee_chatter, :103-110)', () => {
  test('a user employee is kept when its company is the partner company', () => {
    expect(
      selectPartnerChatterEmployeeIds([
        partner({
          partnerId: 10n,
          companyId: 1n,
          users: [
            { userId: 100n, employeeId: 5n, employeeCompanyId: 1n },
            { userId: 101n, employeeId: 6n, employeeCompanyId: 2n },
          ],
        }),
      ]),
    ).toEqual([5n]);
  });

  test('a partner without company keeps any employee', () => {
    expect(
      selectPartnerChatterEmployeeIds([
        partner({
          partnerId: 10n,
          users: [{ userId: 100n, employeeId: 5n, employeeCompanyId: 2n }],
        }),
      ]),
    ).toEqual([5n]);
  });

  test('users without an employee are skipped', () => {
    expect(
      selectPartnerChatterEmployeeIds([
        partner({
          partnerId: 10n,
          companyId: 1n,
          users: [{ userId: 100n, employeeId: null, employeeCompanyId: null }],
        }),
      ]),
    ).toEqual([]);
  });

  test('the employee of one partner is deduplicated, partners are not', () => {
    // .employee_id on several users is a recordset union in first occurrence
    // order; message_post runs once per partner.
    expect(
      selectPartnerChatterEmployeeIds([
        partner({
          partnerId: 10n,
          users: [
            { userId: 100n, employeeId: 5n, employeeCompanyId: 1n },
            { userId: 101n, employeeId: 5n, employeeCompanyId: 1n },
          ],
        }),
        partner({
          partnerId: 11n,
          users: [{ userId: 102n, employeeId: 5n, employeeCompanyId: 1n }],
        }),
      ]),
    ).toEqual([5n, 5n]);
  });
});

describe('planSubscribedCourseMessages (_action_add_members, :70-86)', () => {
  const alreadyEnrolled = partner({
    partnerId: 10n,
    users: [{ userId: 100n, employeeId: 5n, employeeCompanyId: 1n }],
  });
  const newlyEnrolled = partner({
    partnerId: 11n,
    users: [{ userId: 101n, employeeId: 6n, employeeCompanyId: 1n }],
  });

  test('a re-enrolled partner does not repost the subscribe message', () => {
    // test_no_duplicate_subscribe_message_on_reenroll: the already joined
    // partner is not in the returned memberships, the new one is.
    expect(
      planSubscribedCourseMessages({
        memberStatus: 'joined',
        channels: [CHANNEL],
        targetPartners: [alreadyEnrolled, newlyEnrolled],
        resultMemberships: [{ channelId: 1n, partnerId: 11n }],
      }),
    ).toEqual([
      {
        channelId: 1n,
        body: 'The employee subscribed to the course <a href="https://x.test/c/1">Test Channel 1</a>',
        employeeIds: [6n],
      },
    ]);
  });

  test('a partner whose membership was just activated is messaged', () => {
    expect(
      planSubscribedCourseMessages({
        memberStatus: 'joined',
        channels: [CHANNEL],
        targetPartners: [alreadyEnrolled],
        resultMemberships: [{ channelId: 1n, partnerId: 10n }],
      }).map((message) => message.employeeIds),
    ).toEqual([[5n]]);
  });

  test('an invited enrollment posts nothing', () => {
    expect(
      planSubscribedCourseMessages({
        memberStatus: 'invited',
        channels: [CHANNEL],
        targetPartners: [alreadyEnrolled],
        resultMemberships: [{ channelId: 1n, partnerId: 10n }],
      }),
    ).toEqual([]);
  });

  test('each channel messages its own newly joined partners', () => {
    const second = { channelId: 2n, name: 'Test Channel 2', url: 'https://x.test/c/2' };
    expect(
      planSubscribedCourseMessages({
        memberStatus: 'joined',
        channels: [CHANNEL, second],
        targetPartners: [alreadyEnrolled, newlyEnrolled],
        resultMemberships: [
          { channelId: 1n, partnerId: 10n },
          { channelId: 2n, partnerId: 11n },
        ],
      }).map((message) => [message.channelId, message.employeeIds]),
    ).toEqual([
      [1n, [5n]],
      [2n, [6n]],
    ]);
  });

  test('a newly joined partner without employee posts nothing', () => {
    expect(
      planSubscribedCourseMessages({
        memberStatus: 'joined',
        channels: [CHANNEL],
        targetPartners: [partner({ partnerId: 12n })],
        resultMemberships: [{ channelId: 1n, partnerId: 12n }],
      }),
    ).toEqual([]);
  });

  test('the repeated membership partner is deduplicated', () => {
    expect(
      planSubscribedCourseMessages({
        memberStatus: 'joined',
        channels: [CHANNEL],
        targetPartners: [newlyEnrolled],
        resultMemberships: [
          { channelId: 1n, partnerId: 11n },
          { channelId: 1n, partnerId: 11n },
        ],
      }).map((message) => message.employeeIds),
    ).toEqual([[6n]]);
  });
});

describe('planLeftCourseMessages (_remove_membership, :88-101)', () => {
  const member = partner({
    partnerId: 10n,
    users: [{ userId: 100n, employeeId: 5n, employeeCompanyId: 1n }],
  });

  test('every channel messages the same partners', () => {
    const second = { channelId: 2n, name: 'Test Channel 2', url: 'https://x.test/c/2' };
    expect(planLeftCourseMessages({ channels: [CHANNEL, second], partners: [member] })).toEqual([
      {
        channelId: 1n,
        body: 'The employee left the course <a href="https://x.test/c/1">Test Channel 1</a>',
        employeeIds: [5n],
      },
      {
        channelId: 2n,
        body: 'The employee left the course <a href="https://x.test/c/2">Test Channel 2</a>',
        employeeIds: [5n],
      },
    ]);
  });

  test('a partner without employee posts nothing', () => {
    expect(
      planLeftCourseMessages({ channels: [CHANNEL], partners: [partner({ partnerId: 11n })] }),
    ).toEqual([]);
    expect(planLeftCourseMessages({ channels: [CHANNEL], partners: [] })).toEqual([]);
  });
});

describe('course messages', () => {
  test('the subscribed message is the translated source sentence', () => {
    expect(computeSubscribedCourseMessage('A & B', 'https://x.test/c?a=1&b=2')).toBe(
      'The employee subscribed to the course <a href="https://x.test/c?a=1&amp;b=2">A &amp; B</a>',
    );
  });

  test('the left message is the translated source sentence', () => {
    expect(computeLeftCourseMessage('Test Channel 1', 'https://x.test/c/1')).toBe(
      'The employee left the course <a href="https://x.test/c/1">Test Channel 1</a>',
    );
  });
});
