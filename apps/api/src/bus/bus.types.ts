/** One notification as the websocket client receives it (Odoo's bus payload). */
export interface BusMessage {
  readonly type: string;
  readonly payload: unknown;
}

export interface BusNotification {
  readonly id: number;
  readonly message: BusMessage;
}

/** A websocket connection as the bus sees it: only delivery matters here. */
export interface BusRecipient {
  send(notifications: readonly BusNotification[]): void;
}
