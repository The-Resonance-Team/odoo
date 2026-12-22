import { describe, expect, test } from 'bun:test';

import {
  SG_PEPPOL_RECEIVER_DOMAIN,
  isSgPeppolReceiver,
  sgParticipantStatusPlan,
  type SgPeppolCompanyState,
} from '@odoo/addon-l10n-sg';

const receiver = (id: string): SgPeppolCompanyState => ({
  id,
  accountPeppolProxyState: 'receiver',
  routingScheme: '0195',
});
const sender = (id: string): SgPeppolCompanyState => ({
  id,
  accountPeppolProxyState: 'sender',
  routingScheme: '0195',
});
const vnReceiver = (id: string): SgPeppolCompanyState => ({
  id,
  accountPeppolProxyState: 'receiver',
  routingScheme: '0199',
});

describe('Peppol participant status (l10n_sg account_edi_proxy_user.py:7-21)', () => {
  test('the receiver domain is proxy state receiver and routing scheme 0195', () => {
    expect(SG_PEPPOL_RECEIVER_DOMAIN).toEqual([
      ['company_id.account_peppol_proxy_state', '=', 'receiver'],
      ['company_id.routing_scheme', '=', '0195'],
    ]);
  });

  test('isSgPeppolReceiver matches filtered_domain', () => {
    expect(isSgPeppolReceiver(receiver('a'))).toBe(true);
    expect(isSgPeppolReceiver(sender('a'))).toBe(false);
    expect(isSgPeppolReceiver(vnReceiver('a'))).toBe(false);
  });

  test('new receivers are after minus before; the cron triggers only then', () => {
    expect(
      sgParticipantStatusPlan({
        before: [receiver('a')],
        after: [receiver('a'), receiver('b')],
        cronAvailable: true,
      }),
    ).toEqual({ newReceiverIds: ['b'], triggerCron: true });

    expect(
      sgParticipantStatusPlan({
        before: [receiver('a')],
        after: [receiver('a')],
        cronAvailable: true,
      }),
    ).toEqual({ newReceiverIds: [], triggerCron: false });

    expect(
      sgParticipantStatusPlan({
        before: [],
        after: [receiver('a')],
        cronAvailable: false,
      }),
    ).toEqual({ newReceiverIds: ['a'], triggerCron: false });

    // A record that stops matching is not a new receiver.
    expect(
      sgParticipantStatusPlan({
        before: [receiver('a')],
        after: [sender('a')],
        cronAvailable: true,
      }).newReceiverIds,
    ).toEqual([]);
  });
});
