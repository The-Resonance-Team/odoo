export type Id = number;

export type WorldlineTransactionType = 'CardPayment' | 'Refund';

export interface WorldlineWebhookPayload {
  exchange_id: string;
  payment_uuid: string | null;
  payment_method_id: Id;
  pos_session_id: number | null;
}

export interface WorldlinePaymentResult {
  transaction_id: string | null;
  success: boolean;
  card_brand?: string;
  card_no?: string | false;
  payment_method_authcode?: string;
  error?: string;
}

export type WorldlineStatusResult =
  | { status: 'pending' }
  | { status: 'pending'; error: string }
  | ({ status: 'done'; exchange_id: string } & WorldlinePaymentResult);

export interface WorldlineNotification {
  type: 'ir.actions.client';
  tag: 'display_notification';
  params: {
    type: 'success' | 'danger' | 'warning' | 'info';
    message: string;
  };
}
