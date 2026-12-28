# My Subscription

## Scope

Odoo 20 `mysubscription` (pinned ref `67611077d3ee`) backend dashboard helper for subscription/IAP status.

## Ported (behavior)

- `_has_subscription`: active only when enterprise code exists and expiration is parseable and in the future (UTC comparison).
- `get_dashboard_data` shaping: base_url, has_subscription, enterprise_code visible only to system users, show_database_action passthrough.
- `get_iap_data` gate decision: only system users and only when `iap.account` model exists.

## Unported / unknown

- Odoo config params/DB manager/enterprise subscription service integration, IAP account RPC/action/credit URL behavior, frontend OWL dashboard/components/assets, and session/user model wiring.
- Datetime parsing follows ISO-like UTC normalization in TS; exact Odoo `fields.Datetime.from_string` edge cases are **unknown**.
