import type { FlutterwavePaymentData } from '../index';

// payment_flutterwave/tests/common.py verification_data["data"].
export const verificationData: FlutterwavePaymentData = {
  id: '123456789',
  status: 'successful',
  card: {
    last_4digits: '2950',
    token: 'flw-t1nf-f9b3bf384cd30d6fca42b6df9d27bd2f-m03k',
  },
  customer: { email: 'user@example.com' },
};
