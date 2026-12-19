// `ir.websocket` payment channels.
// Source: Odoo 20 addons/payment/models/ir_websocket.py and
// addons/payment/utils.py:24-43 (access token).

import { checkAccessToken } from './access-token';

export interface ParsedTransactionChannel {
  readonly transactionId: number;
  readonly accessToken: string;
}

/**
 * Parse a `payment_transaction_channel:<id>,<token>` channel.
 *
 * Odoo `_get_transaction_from_channel` (ir_websocket.py:60-78) checks the
 * channel contains "payment_transaction_channel", splits on ":" and "," and
 * requires a digital id. Malformed channels raise in Odoo; the port returns
 * null. Python `isdigit` accepts Unicode digits, the port only ASCII digits.
 */
export function parseTransactionChannel(channel: string): ParsedTransactionChannel | null {
  if (!channel.includes('payment_transaction_channel')) return null;
  const channelValues = channel.split(':')[1];
  if (channelValues === undefined) return null;
  const channelParts = channelValues.split(',');
  if (channelParts.length !== 2) return null;
  const [transactionIdText, accessToken] = channelParts;
  if (!/^[0-9]+$/.test(transactionIdText)) return null;
  return { transactionId: Number(transactionIdText), accessToken };
}

/**
 * Resolve a channel to a transaction id when it exists and its access token
 * is valid (Odoo compares the token against
 * `generate_access_token(tx.id)`).
 */
export function resolveTransactionChannel(
  channel: string,
  secret: string,
  transactionExists: (id: number) => boolean,
): number | null {
  const parsed = parseTransactionChannel(channel);
  if (!parsed || !transactionExists(parsed.transactionId)) return null;
  return checkAccessToken(parsed.accessToken, secret, [parsed.transactionId])
    ? parsed.transactionId
    : null;
}

/**
 * `_build_bus_channel_list` (ir_websocket.py:32-58): transaction channels
 * become their transaction, invalid ones are dropped, and other channels are
 * kept unchanged. Returns transaction ids in place of the records.
 */
export function buildBusChannelList(
  channels: readonly (string | number)[],
  secret: string,
  transactionExists: (id: number) => boolean,
): (string | number)[] {
  const newChannels: (string | number)[] = [];
  for (const channel of channels) {
    if (typeof channel === 'string' && channel.includes('payment_transaction_channel')) {
      const transactionId = resolveTransactionChannel(channel, secret, transactionExists);
      if (transactionId !== null) newChannels.push(transactionId);
    } else {
      newChannels.push(channel);
    }
  }
  return newChannels;
}

/**
 * `_subscribe` (ir_websocket.py:11-30) only resends the status of
 * already post-processed transactions.
 */
export function shouldResendTransactionStatus(isPostProcessed: boolean): boolean {
  return isPostProcessed;
}
