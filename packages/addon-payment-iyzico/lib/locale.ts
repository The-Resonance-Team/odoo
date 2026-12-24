// Locale decision shared by the transaction payload and the controller detail
// request.
// Source: odoo-old/addons/payment_iyzico/models/payment_transaction.py
// (locale key) and controllers/main.py (_verify_and_process), Odoo 20 @
// 67611077d3ee: Turkish only for tr_TR, English otherwise.

/** 'tr' when the environment language is tr_TR, 'en' otherwise. */
export function paymentLocale(language: string): 'tr' | 'en' {
  return language === 'tr_TR' ? 'tr' : 'en';
}
