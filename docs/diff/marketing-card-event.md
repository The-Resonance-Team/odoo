# Marketing card for events

## Scope

Odoo 20's `marketing_card_event` addon extends `card.campaign` and
`mailing.mailing` with event-scoped behavior. This slice ports the pure
decision helpers of `models/card_campaign.py` and `models/mailing_mailing.py`;
the ORM wiring, model selection queries, views, controllers and storage stay
with the caller. The behavior lives in `packages/addon-marketing-card-event`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/marketing_card_event/`). Line numbers are that
checkout's. Odoo test references are `addons/marketing_card_event/tests/test_mailing.py`.

"Ported" means the pure body is in `addon-marketing-card-event` and
unit-tested; it does not mean the ORM wiring, searches, writes, commits or
views around it are ported.

## Method mapping

### `card.campaign` (`models/card_campaign.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_allowed_event_model_names` | `18-22` | `getAllowedEventModelNames` (`lib/card-campaign.ts`) | **Ported**: filters model names starting with `event.` from the campaign model selection. Evidence: package tests. |
| `_compute_target_url_placeholder` (override) | `10-17` | `computeTargetUrlPlaceholder` (`lib/card-campaign.ts`) | **Ported**: event models with an `event_id` field get the Event page placeholder; published mixins keep the "Target record" wording; otherwise the base home-page placeholder applies. Evidence: package tests. |
| `_get_record_url` (override) | `29-36` | `getRecordUrl` (`lib/card-campaign.ts`) | **Ported**: falls back to `event_id.event_share_url` when the record has no URL and is an allowed event model with `event_id`. Evidence: package tests. |

### `mailing.mailing` (`models/mailing_mailing.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_mailing_domain_event_id` | `46-60` | `getMailingDomainEventId` (`lib/mailing.ts`) | **Ported**: returns the event id from an explicit `=` or single-element `in` condition on `event_id`. Evidence: package tests. |
| `_compute_mailing_domain` (override) | `12-44` | `computeMailingDomain` / `transformMailingDomain` (`lib/mailing.ts`) | **Ported** for the event-specific branch: event-id extraction with preview-record fallback, the no-condition AND, and the `optimize`/`map_conditions`/`optimize` path that rewrites `in` to `=` and back. The super rebuild, model access and field writes stay with the caller. Evidence: package tests. |

### `event.event` (`models/event_event.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `action_open_card_mailing` | `9-22` | none | **Gap**: controller/action window payload with view references and context construction; storage and view layer, not pure. |

## Gaps

- `event.event.action_open_card_mailing` is an action dictionary builder depending on views, `ir.model` and `card.campaign`; not ported.
- `_compute_target_url_placeholder` base behavior depends on `website.published.mixin` checks and translations; the mixin check is left to the caller.
- `_compute_mailing_domain` super rebuild and `_parse_mailing_domain`/`optimize` model-dependent optimization are approximated; only the event-id rewrite is ported.
