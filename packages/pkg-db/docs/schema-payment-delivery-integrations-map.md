# Payment and delivery integrations storage map (slice S9)

> **Update:** the rule `rule:prisma:no-runtime-statutory-config` does not apply to this repository, so the "tax-blocked" tables and columns below are no longer blocked ([ADR 0010](../../../docs/adr/0010-odoo-shaped-tax-storage.md)). They are not yet ported; the text below is the historical record.

Slice S9 of the port stack: the 23 payment provider addons (`payment_adyen` to `payment_xendit`, tier 8) and
`account_qr_code_emv` (tier 9). It stores data only. It does not talk to any provider, sign requests, process
webhooks or render QR codes. A mapped field does not establish import support or Odoo behavior parity. No table is
reported missing for S9 (and `delivery` addons are not in this slice): the slice is columns that arrive on existing tables.

## Evidence profile

- Source: `odoo-old` (Odoo 20), read with the Python AST. Live columns: `packages/pkg-db/docs/evidence/odoo20-capture/c2-columns.csv`.
- Scope: S9 rows of `05-addon-order.csv` (local workflow notes, not committed) (29 addons).
- Not verified: no reference database was built, so constraint names are not compared with a real Odoo catalog.

## Ported (32 sidecars, 97 columns)

Every column an S9 addon declares on `payment_provider`, `payment_token`, `payment_transaction` or `res_partner_bank`
is a sidecar column (ADR 0006). Column counts exclude the key column. Provider credentials (`*_secret_key`,
`*_access_token`, `*_hmac_key`) are plain `text`, the same stance as earlier slices (see `s9/decisions.md`).

| Odoo table | Rewrite model | Addon (tier) | Columns |
| --- | --- | --- | ---: |
| `payment_provider` | `PaymentProviderPaymentAdyen` | payment_adyen (8) | 5 |
| `payment_token` | `PaymentTokenPaymentAdyen` | payment_adyen (8) | 1 |
| `payment_provider` | `PaymentProviderPaymentAps` | payment_aps (8) | 4 |
| `payment_provider` | `PaymentProviderPaymentAsiapay` | payment_asiapay (8) | 4 |
| `payment_provider` | `PaymentProviderPaymentAuthorize` | payment_authorize (8) | 5 |
| `payment_token` | `PaymentTokenPaymentAuthorize` | payment_authorize (8) | 1 |
| `payment_provider` | `PaymentProviderPaymentBuckaroo` | payment_buckaroo (8) | 2 |
| `payment_token` | `PaymentTokenPaymentDemo` | payment_demo (8) | 1 |
| `payment_provider` | `PaymentProviderPaymentDpo` | payment_dpo (8) | 2 |
| `payment_provider` | `PaymentProviderPaymentEcpay` | payment_ecpay (8) | 3 |
| `payment_provider` | `PaymentProviderPaymentFlutterwave` | payment_flutterwave (8) | 3 |
| `payment_token` | `PaymentTokenPaymentFlutterwave` | payment_flutterwave (8) | 1 |
| `payment_provider` | `PaymentProviderPaymentIyzico` | payment_iyzico (8) | 2 |
| `payment_provider` | `PaymentProviderPaymentMercadoPago` | payment_mercado_pago (8) | 5 |
| `payment_token` | `PaymentTokenPaymentMercadoPago` | payment_mercado_pago (8) | 1 |
| `payment_provider` | `PaymentProviderPaymentMollie` | payment_mollie (8) | 1 |
| `payment_token` | `PaymentTokenPaymentMollie` | payment_mollie (8) | 1 |
| `payment_provider` | `PaymentProviderPaymentNuvei` | payment_nuvei (8) | 3 |
| `payment_provider` | `PaymentProviderPaymentPaymob` | payment_paymob (8) | 5 |
| `payment_provider` | `PaymentProviderPaymentPaypal` | payment_paypal (8) | 11 |
| `payment_transaction` | `PaymentTransactionPaymentPaypal` | payment_paypal (8) | 2 |
| `payment_provider` | `PaymentProviderPaymentPayu` | payment_payu (8) | 2 |
| `payment_provider` | `PaymentProviderPaymentQfpay` | payment_qfpay (8) | 2 |
| `payment_provider` | `PaymentProviderPaymentRazorpay` | payment_razorpay (8) | 8 |
| `payment_provider` | `PaymentProviderPaymentRedsys` | payment_redsys (8) | 3 |
| `payment_provider` | `PaymentProviderPaymentStripe` | payment_stripe (8) | 3 |
| `payment_token` | `PaymentTokenPaymentStripe` | payment_stripe (8) | 2 |
| `payment_provider` | `PaymentProviderPaymentTossPayments` | payment_toss_payments (8) | 2 |
| `payment_transaction` | `PaymentTransactionPaymentTossPayments` | payment_toss_payments (8) | 1 |
| `payment_provider` | `PaymentProviderPaymentWorldline` | payment_worldline (8) | 5 |
| `payment_provider` | `PaymentProviderPaymentXendit` | payment_xendit (8) | 3 |
| `res_partner_bank` | `PartnerBankAccountAccountQrCodeEmv` | account_qr_code_emv (9) | 3 |

## Not ported

- `payment_provider.code` (23 report rows, one per provider addon): the column already exists in `PaymentProvider`; each addon only
  adds a `selection_add` value, so the selection stays open and unchecked.
- Tier 10 addons `pos_adyen`, `pos_mollie`, `pos_stripe` (9 columns on `pos_config` and `pos_payment_method`) and
  `account_payment_custom` (no column): deferred; the tier-number problem was resolved in S11 by zero-padded tiers.
- Tax-blocked tables and FK-dependent join tables: none in S9. The tax rule text was not found and is not guessed.
- Columns that are not stored (computed or related): none reported for S9.

## Constraints

- 3 new CHECKs on closed selections (`asiapay_brand`, `asiapay_secure_hash_function`, `demo_simulated_state`).
- No unique key, index or SQL constraint in the S9 addons. `@api.constrains` rules are not ported.
