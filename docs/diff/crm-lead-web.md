# CRM lead web write surface

`crm.lead` writes are mapped in `apps/api/src/web/web.writes.crm-lead.ts`
(field/column maps, defaults and validation),
`apps/api/src/web/web.writes.crm-lead.stages.ts` (stored `crm.stage` lookup)
and `apps/api/src/web/web.writes.crm-lead.states.ts` (create/write state
computations), attached as `ModelWrites` to `crmLeadModel` in
`apps/api/src/web/web.models.crm-lead.ts`. Session policy lives in
`apps/api/src/web/web.writes.policy.ts`. The generic engine in
`web.writes.ts` serves create, write, unlink/web_unlink, name_create,
web_save, copy, default_get, action_archive, action_unarchive and
toggle_active; `apps/web/src/core/network/routes.ts` adds `crm.lead` to
`WRITABLE_MODELS`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at `67611077d3ee`:
`addons/crm/models/crm_lead.py`, `addons/crm/models/crm_stage.py`,
`addons/sales_team/models/crm_tag.py`, `addons/utm/models/utm_mixin.py`,
`odoo/orm/models.py` and `addons/web/models/models.py`. The pure computations
reused from `@odoo/addon-crm` are documented in [CRM lead behavior](crm-lead.md)
and [CRM probability and expected revenue](crm-probability.md).

## Field mapping

All fields below are declared in `web.models.crm-lead.ts` (`fields_get` and
read projection) and mapped to Prisma `CrmLead` columns in `crmLeadWrites`.

| Odoo field | Prisma target | Odoo source |
| --- | --- | --- |
| `name` (required) | `CrmLead.name` | `crm_lead.py:104-106` |
| `active`, `description`, `color` | `active`, `description`, `color` | `:124`, `:141`, `:125` |
| `type`, `priority` | `type`, `priority` | `:126-132`, `crm_stage.py:7-12` |
| `contact_name`, `partner_name`, `email_from`, `phone`, `city` | `contactName`, `partnerName`, `emailFrom`, `phone`, `city` | `:171-192`, `:209` |
| `expected_revenue`, `probability`, `date_deadline` | `expectedRevenue` (Decimal), `probability` (Float), `dateDeadline` (@db.Date) | `:143`, `:218-221`, `:164` |
| `state_id`, `country_id` | `stateId`, `countryId` | `:210-216` |
| `partner_id`, `company_id`, `user_id`, `stage_id`, `team_id`, `lost_reason_id` | `partnerId`, `companyId`, `userId`, `stageId`, `teamId`, `lostReasonId` | `:167`, `:120`, `:107`, `:133`, `:114`, `:230` |
| `campaign_id`, `medium_id`, `source_id` | `campaignId`, `mediumId`, `sourceId` | `:245-247`, `utm_mixin.py:29-34` |
| `tag_ids` (many2many) | `CrmLeadTag(leadId, tagId)` -> `CrmTag` | `:138-140`, `crm.prisma:199-207`, `sales_team.prisma:66-72` |

`id`, `display_name`, `date_open`, `date_closed`, `create_date`, `write_date`
and `won_status` are read-only and reject explicit writes with 400, matching
Odoo's `readonly=True` / stored-compute fields (`:155-163`, `:224-229`).

## Stored-data defaults

| Field | Rewrite default | Odoo 20 source |
| --- | --- | --- |
| `active` | `true` | `crm_lead.py:125` |
| `priority` | `'0'` (Low) | `:130-132`, `crm_stage.py:7-12` |
| `color` | `0` | `:141` |
| `expected_revenue`, `automated_probability` | `0` | `:143`, `:221` |
| `date_closed` | `null` | `:155` |
| `user_id` | session user id when the `User` row exists | `:107-110` (`default=lambda self: self.env.user`) |
| `type` | `'lead'` when the session user has `crm.group_use_lead`, else `'opportunity'` | `:126-129` |
| `stage_id` (create only) | first non-folded visible `CrmStage` ordered by `sequence, id`, restricted by `CrmStageCrmTeam` when a team is set | `:339-343`, `:1001-1025`, `crm_stage.py:86-103` |

`default_get` returns the static defaults plus the session-derived `user_id`
and `type`; `stage_id` is computed on create (not by Odoo's `default_get`) and
returns `false` in `default_get`. No stage, user or tag id is invented: when
the stored `CrmStage` table has no visible row, `stage_id` stays null; when
the session user has no `User` row, `user_id` stays null. When an explicit
`stage_id` is restricted to teams that do not include the lead's team,
`computeStageId` replaces it with the visible stage
(`crm_lead.py:339-343`).

## Stage, probability and state computations

The hooks use the pure ports from `@odoo/addon-crm` and only stored
`CrmStage.isWon` / `CrmStageCrmTeam` rows plus explicit write values:

- **Probability range** (`validateLeadValues`): `0 <= probability <= 100`,
  otherwise 400 (`crm_lead.py:249-252`, `_check_probability` SQL constraint).
- **Won stage validity** (`afterCreate` / `afterWrite`): a stored won stage
  requires `probability == 100`, otherwise 400 inside the write transaction
  (`crm_lead.py:257-262`, `_check_won_validity`).
- **Create in a won stage**: with no explicit probability, both `probability`
  and `automated_probability` become `100` (the won-stage outcome without
  running the naive Bayes scoring) and `date_closed` is stamped
  (`computeCreateDateClosed`, `crm_lead.py:729-737`).
- **Write to a won stage** (`beforeWrite`, `computeStageChange`): a real stage
  change stamps `date_last_stage_update` and forces `active: true`,
  `probability: 100`, `automated_probability: 100`
  (`crm_lead.py:760-784`; `crm_stage.py:70-85`).
- **Write dates** (`computeDateClosedUpdate`, `crm_lead.py:786-811`):
  `probability >= 100` or `active: false` stamps `date_closed`; a positive
  probability clears it; a non-won stage change with no explicit probability
  clears it; won-to-won stage changes keep `date_closed`. Clearing `user_id`
  clears `date_open`, and assigning a different user stamps it with the
  transaction time (`:776-781`). Create stamps `date_open` for an assigned
  lead and `date_last_stage_update` when unset (`:345-355`).
- **`won_status`** (`computeWonStatus`, `:562-570`): `won` when
  `probability == 100` in a won stage, `lost` when inactive at probability 0,
  otherwise `pending`. Maintained on create, write, archive, unarchive and
  `toggle_active` inside the write transaction.

## Verified against Odoo 20

- `apps/api/src/web/web.writes.crm-lead.spec.ts` covers `default_get` with
  stored group membership, create mapping all 24 scalar/many2one fields,
  stored stage selection and team restrictions, won-stage forcing and
  `won_status`, and assignment/closed date decisions.
- `apps/api/src/web/web.writes.crm-lead.methods.spec.ts` covers
  `web_save` create/write with `tag_ids` commands 0-6 (translated `crm.tag.name`
  stored as `{ en_US: ... }`), `name_create`, `copy`, archive/toggle_active
  and `unlink`/`web_unlink` (cascading `CrmLeadTag` rows).
- `apps/api/src/web/web.writes.crm-lead.validation.spec.ts` covers strict 400
  validation (unknown/readonly fields, scalar types, dates, selections,
  probability range, x2many tuples and comodel fields, unknown tag ids),
  won-stage validity rollback, injected link-failure rollback in the parent
  transaction, and 403 session policy (missing session and public user).
- `apps/api/src/web/web.models.crm-lead.spec.ts` verifies the new address and
  UTM fields in fields_get and read projections.

## Intentional differences and documented limits

- **Session policy**: `policy: 'internal'` requires an authenticated,
  non-public session. Odoo's detailed `crm.lead` ACLs
  (`addons/crm/security/ir.access.csv:2-5`: `group_sale_salesman` personal
  rule `cru`, `group_sale_salesman_all_leads` `cru`,
  `group_sale_manager` `crud`, multi-company record rule) are not ported.
- **Automated probability / scoring**: `_compute_probabilities`, naive Bayes
  scoring, `CrmLeadScoringFrequency` updates and the cron are not run on
  web writes; `automated_probability` is only forced to 100 on a won stage.
- **Lead/opportunity conversion and actions**: `action_set_won`,
  `action_set_lost`, `action_convert_to_opportunity`, `convert_opportunity`,
  `_handle_partner_assignment`, `_handle_salesmen_assignment`, partner
  creation and `_handle_won_lost` frequency updates are not served.
- **Mail and activity side effects**: chatter creation messages, followers,
  tracking, `mail.activity` plans, mass mailing and SMS hooks are not run.
- **Partner/computed cascades**: `_compute_team_id`, `_compute_company_id`,
  `_compute_name`, `_compute_contact_name`, `_compute_partner_name`,
  `_compute_partner_address_values`, `_compute_email_from`/`_compute_phone`
  and their inverses (including `email_normalized`, `phone_sanitized`,
  `email_state`, `phone_state`) are not triggered by writes. The rewrite
  stores the values sent by the client and the state computations above.
- **Website cleaning**: `crm_lead.py:729-732, 760-761` calls
  `res.partner._clean_website`; `website` is not part of the write surface.
- **`copy`**: generic `copyValues` duplicates writable scalar/many2one fields
  and optional defaults, without `copy_data`'s `type`/`date_open`/inactive
  user handling (`:954-969`), without `tag_ids` and without lead properties.
- **Multi-id won-stage `date_closed`**: Odoo's won-stage split
  (`crm_lead.py:797-811`) updates `date_closed` per record; the generic
  engine applies one `data` dict to every id, so a mixed won/not-won batch
  moving to a won stage writes one uniform `date_closed`.
- **`crm.tag` color**: Odoo's random `_get_default_color` (`crm_tag.py:12-14`)
  is not ported; CREATE(0) leaves `color` null unless explicitly supplied.
- **`many2many` duplicate links**: `LINK(4)` on an already-linked tag is not
  deduplicated by the generic relation engine (the join table has a composite
  primary key); `SET(6)` clears before linking and is safe.
- **Storage differences**: `date_deadline` uses Odoo's `YYYY-MM-DD` wire
  format and `false`/null clears it; `expected_revenue` is a Prisma Decimal;
  `priority` is an open selection with no CHECK in the migration.

## Unknown

- No differential run against a live Odoo 20 server was performed; expected
  values come from the pinned source and focused fake-delegate tests.
- Context-dependent defaults (`utm.mixin.default_get`, rule-based assignment,
  company context) and translation-context behavior are not modelled.