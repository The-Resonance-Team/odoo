// Odoo 20 source: addons/pos_glory_cash/static/src/glory_service.js (connect)
// and payment_glory.js (gloryAmountToPosAmount / sendPaymentRequest amount).

import { WEBSOCKET_URL } from './constants';

/**
 * Build the Glory websocket endpoint. HTTPS uses wss:3001 unless local network
 * access forces plain ws:3000; HTTP uses ws:3000.
 */
export function buildGloryWebsocketEndpoint(
  ip: string,
  options: { protocol: 'https:' | 'http:' | string; forceHttp?: boolean },
): string {
  const protocol = options.protocol === 'https:' && !options.forceHttp ? 'wss:' : 'ws:';
  const port = protocol === 'wss:' ? 3001 : 3000;
  return `${protocol}//${ip}:${port}${WEBSOCKET_URL}`;
}

/** Convert a Glory cent amount to a POS currency amount (unrounded). */
export function gloryAmountToPosAmount(amountInCents: number, decimalPlaces: number): number {
  return amountInCents / Math.pow(10, decimalPlaces);
}

/** Convert a POS currency amount to Glory cents (rounded to nearest integer). */
export function posAmountToGloryCents(amount: number, decimalPlaces: number): number {
  return Math.round(amount * Math.pow(10, decimalPlaces));
}
