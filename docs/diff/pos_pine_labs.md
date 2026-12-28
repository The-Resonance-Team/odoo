# pos_pine_labs

## Scope

Odoo 20 `pos_pine_labs` (pinned ref `67611077d3ee`) adds Pine Labs terminal integration to POS.

Ported into `@odoo/addon-pos-pine-labs` as pure request/response mapping and decision logic.

## Ported (behavior)

- Terminal provider selection extension (`pine_labs`).
- Allowed endpoint allowlist and URL selection (prod/UAT).
- Pine Labs request body/URL construction for make-payment, fetch-status, cancel.
- Response mapping/normalization for make-payment, fetch-status, cancel results.
- INR currency constraint decision.
- Allowed payment mode resolution/mapping and auto-cancel duration/notification constants.

## Unported / unknown

- HTTP transport (`requests.post`), ORM models/fields, views, assets, OWL frontend payment interface and polling.
- End-to-end Pine Labs device/API parity remains unknown (no live differential run).
- Workspace dependency on `@odoo/addon-point-of-sale` declared in metadata but runtime integration not verified.
