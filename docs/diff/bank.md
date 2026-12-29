# Bank models (web surface)

## Scope

Web model descriptors for `res.partner.bank` and `clearing.label` (Odoo 20 base).

## Evidence

- Odoo 20 reference (pinned `67611077d3ee`): `odoo/addons/base/models/res_partner_bank.py` defines `res.partner.bank` with denormalized bank fields (`bank_name`, `bank_bic`, `clearing_label_id`, `clearing_number`, address, `account_number`, `sanitized_account_number`, `allow_out_payment`).
- Odoo 20 reference: `odoo/addons/base/models/clearing_label.py` defines `clearing.label` (`name`, `country_id`, related `country_code`).
- No `res.bank` model exists in the Odoo 20 base reference (`_name = 'res.bank'` not found); bank identity is stored on `res.partner.bank`.
- Rewrite schema: `packages/pkg-db/prisma/models/banking.prisma` (`PartnerBankAccount`, `ClearingLabel`).

## Status

| Item | Status | Notes |
| --- | --- | --- |
| `res.partner.bank` read fields | verified (minimal) | Stored/relational fields projected from `PartnerBankAccount`; `display_name` computed as Odoo (`account_number - bank_name` / `account_number`). |
| `res.partner.bank` writes | verified (minimal) | Safe column/many2one mapping; create defaults `active=true`, `allow_out_payment=false`, `sequence=10`. |
| `res.partner.bank` sanitization | intentional difference | `sanitized_account_number` and uppercased `bank_bic` are refreshed by an after-create/write hook; Odoo's full `_sanitize_vals`/constraint/onchange surface is not ported. |
| `res.partner.bank` computed/derived fields | unknown / not exposed | `account_type`, `show_clearing_number`, `color`, country/holder computes, constraints and `_find_or_create_bank_account` not exposed. |
| `clearing.label` read/write | verified (minimal) | `name`, `country_id`, `country_code`, `display_name` (= name). |
| `clearing.label` formatted display name | intentional difference | Odoo's `formatted_display_name` context renders `name \v --country--`; rewrite returns plain `name`. |

## Evidence commands

- `cd apps/api && bun test src/web/web.models.bank.spec.ts src/web/web.writes.bank.spec.ts`
