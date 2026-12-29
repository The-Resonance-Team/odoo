# pos_qfpay

## Scope

Odoo 20 `pos_qfpay` (pinned ref `67611077d3ee`) adds QFPay terminal support to POS.

Ported into `@odoo/addon-pos-qfpay` as pure decision/request/signature logic.

## Ported (behavior)

- QFPay provider identity and terminal-provider selection extension.
- POS loaded-field extension (`qfpay_*_payment_type`, terminal config fields).
- HKD currency constraint decision.
- Trade-number format/parse (`MMDD/...` shape) and trade-ref helpers.
- Request signing payload formatting, MD5 digest, AES-128-CBC payload encryption/signature inputs.
- Webhook notification signature verification and dispatch payload construction.

## Unported / unknown

- ORM models/fields, HTTP controllers/routes, OWL frontend assets, neutralize SQL, and tours.
- End-to-end QFPay API parity and real cryptographic/runtime behavior against live devices/services remain unknown (logic ported from source; no live differential run).
- Workspace dependency on `@odoo/addon-point-of-sale` is declared in package metadata but not validated by a runtime integration.
