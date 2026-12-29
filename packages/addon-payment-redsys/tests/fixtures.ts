// Values copied from Odoo 20 payment_redsys (commit 67611077d3ee).
// tests/common.py:26-52 builds the merchant parameters; the encoded string is
// Python's json.dumps of them, where 1111.11 * 100 is 111110.99999999999.

export const SECRET_KEY = 'a1b2c3d4e5f6g7h8a1b2c3d4e5f6g7h8';
export const REFERENCE = 'Test Transaction';
export const ENCODED_MERCHANT_PARAMETERS =
  'eyJEc19PcmRlciI6ICJUZXN0IFRyYW5zYWN0aW9uIiwgIkRzX0Ftb3VudCI6IDExMTExMC45OTk5OTk5OTk5OSwgIkRzX0N1cnJlbmN5IjogOTc4LCAiRHNfQ2FyZF9CcmFuZCI6ICIxIiwgIkRzX1Jlc3BvbnNlIjogIjAwMDAifQ==';
export const EXPECTED_SIGNATURE = 'upzUj96lLgOEUP5lvaj7lz0Se4MXmc5_GoJ32ACqZ3A=';
export const MERCHANT_PARAMETERS = {
  Ds_Order: REFERENCE,
  Ds_Amount: 111110.99999999999,
  Ds_Currency: 978,
  Ds_Card_Brand: '1',
  Ds_Response: '0000',
} as const;

export const EUR = { name: 'EUR', isoNumeric: 978, decimalPlaces: 2 } as const;
export const JPY = { name: 'JPY', isoNumeric: 392, decimalPlaces: 0 } as const;
export const USD = { name: 'USD', isoNumeric: 840, decimalPlaces: 2 } as const;
