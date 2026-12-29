import { WORLDLINE_WEBHOOK_PATH } from './constants';
import type { WorldlineNotification } from './types';

export function computeWorldlineWebhookUrl(baseUrl: string): string {
  return `${baseUrl}${WORLDLINE_WEBHOOK_PATH}`;
}

export function getWorldlineCurrency(input: {
  journalCurrencyName?: string | null;
  companyCurrencyName: string;
}): string {
  return input.journalCurrencyName ?? input.companyCurrencyName;
}

export function canSendWorldlineRequest(hasPosUserGroup: boolean): boolean {
  return hasPosUserGroup;
}

export function worldlineAccessErrorMessage(): string {
  return "Only 'group_pos_user' are allowed to send a Worldline API payment request";
}

export function buildWorldlineNotification(
  level: WorldlineNotification['params']['type'],
  message: string,
): WorldlineNotification {
  return {
    type: 'ir.actions.client',
    tag: 'display_notification',
    params: { type: level, message },
  };
}

export function planWorldlineTestAction(result: { error?: string }): WorldlineNotification {
  if (result.error) {
    return buildWorldlineNotification('danger', `Worldline request failed: ${result.error}`);
  }
  return buildWorldlineNotification(
    'success',
    'Worldline request sent successfully. Check the terminal to see if the image is displayed.',
  );
}
