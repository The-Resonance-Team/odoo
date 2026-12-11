# IAP mail

## Scope

Odoo 20 `iap_mail` is the auto-installed bridge between `iap` and `mail`. It
extends `iap.account` with `mail.thread` tracking on three fields and adds four
bus notification helpers; the whole Python side is
`models/iap_account.py`, 44 lines. The rest of the addon is presentation:
a chatter on the IAP account form, company-enrichment mail templates, a
webclient service for the `iap_notification` bus payload and a stylesheet.

The rewrite's storage already exists: `IapAccount`,
`IapAccountCompany` and `IapAccountWarningUser` in
`packages/pkg-db/prisma/models/iap/iap.prisma` carry
`company_ids`, `warning_threshold` and `warning_user_ids` (and
`balance_amount`). Storage is not behavior. This slice adds the pure
behavior in `packages/addon-iap-mail`: one root entry point,
`packages/addon-iap-mail/index.ts`, with `lib/` private. Tests import only
that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-iap-mail` sits in tier 3, above `addon-mail` (tier 2) and level with
`addon-account`/`addon-maintenance`. The manifest depends on `iap` and
`mail`; the package imports no addon today because its functions take plain
values.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/iap_mail/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure body is in `addon-iap-mail` and unit-tested; it does
not mean the ORM wiring, bus delivery, tracking or DML around it is ported.

## Method mapping

### `iap.account` (`models/iap_account.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_inherit = ['iap.account', 'mail.thread']` | `8` | none | **Out of scope**: model inheritance and the mail.thread mixin. |
| `company_ids`, `warning_threshold`, `warning_user_ids` with `tracking=True` | `11-13` | none | **Storage only** (`IapAccountCompany`, `IapAccount.warningThreshold`, `IapAccountWarningUser`); chatter tracking is mail.thread behavior, not ported here. |
| `_send_success_notification` | `15-17` | `buildSuccessNotification` | **Ported**: `_send_status_notification(message, 'success', title=title)`. The `_bus_send` call is the caller's. No Odoo test; derived from the source. |
| `_send_error_notification` | `19-21` | `buildErrorNotification` | **Ported**: `_send_status_notification(message, 'danger', title=title)`. No Odoo test; derived from the source. |
| `_send_status_notification` | `23-31` | `buildStatusNotification` | **Ported** for the params dict: `{message, type: status}` plus `title` only when it `is not None` (an empty string is kept). The bus send (`self.env.user._bus_send("iap_notification", params)`, `bus_listener_mixin.py:15-22`) is not ported. No Odoo test; derived from the source. |
| `_send_no_credit_notification` | `33-39` | `buildNoCreditNotification` | **Ported** for the params dict: `{title, type: 'no_credit', get_credits_url}`. The URL comes from `iap.account.get_credits_url` (`addons/iap/models/iap_account.py:288-306`), an HTTP + ORM call; the caller resolves it. No Odoo test; derived from the source. |

The four helpers end in `_bus_send`, a side effect over `bus.bus`; the
builders return the payload instead. Odoo's key names are kept because the
webclient service reads them (`static/src/js/services/iap_notification_service.js:8-35`:
`type == "no_credit"` shows `title` with a Buy button opening
`get_credits_url`, anything else shows `message` with `title` and `type`).

## Out of scope

- Views and the chatter: `views/iap_views.xml` inherits the IAP account form
  and appends `<chatter/>`.
- Data: `data/mail_templates.xml` holds the `enrich_company` and
  `enrich_company_by_dnb` mail templates (partner_autocomplete content).
- Static assets: the `iap_notification` bus service and the stylesheet.
- Bus delivery, user notification preferences and the frontend rendering.
- The `iap` base addon itself (account token, credits URL, HTTP calls).

## Unknown

- Runtime parity with Odoo: no differential run. `iap_mail` ships no tests,
  so expected values come from the source only.
- Which bus channel the notification reaches (the JS subscribes to
  `iap_notification` through `bus_service`), and how a user's notification
  type (`res.users.notification_type`) affects it: not established here.
- Whether the message and title are translated before sending: the source
  sends them as given (only the JS button label uses `_t`). Not verified.

## Intentional differences

- Odoo `False` is `null`; a missing title is represented by an absent
  property, matching the source dict.
