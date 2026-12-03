# Port stack report: Odoo database layer, slices S1 to S10

> **Update:** the rule `rule:prisma:no-runtime-statutory-config` does not apply to this repository, so the "tax-blocked" tables and columns below are no longer blocked ([ADR 0010](../../../docs/adr/0010-odoo-shaped-tax-storage.md)). They are not yet ported; the text below is the historical record.

Ten stacked PRs port the missing Odoo tables and columns into `packages/pkg-db`. Nothing is merged. The stack sits on
`docs/db-design-decisions` (PR #36) on `schema-rewrite` (PR #34) on `docs/canary-rule-exception` (PR #33) on `main`.
Sources for every number: `sN/counts.md` (local workflow notes, not committed), `decisions.md`, `review.md`, `pr.json`, and the
`gh pr view` / `gh pr checks` output of the day this report was written.

## 1. Pull requests

| Slice | PR | Branch | Base | CI | CI fixes |
| --- | ---: | --- | --- | --- | --- |
| S1 kernel and platform | #37 | `slice/s1-kernel-platform` | `docs/db-design-decisions` | pass | none |
| S2 communication platform | #38 | `slice/s2-communication-platform` | `slice/s1-kernel-platform` | pass | none |
| S3 product catalog | #39 | `slice/s3-product-catalog` | `slice/s2-communication-platform` | pass | none |
| S4 accounting and analytic | #40 | `slice/s4-accounting-analytic` | `slice/s3-product-catalog` | pass | none |
| S5 inventory, procurement, manufacturing | #41 | `slice/s5-inventory-mrp` | `slice/s4-accounting-analytic` | pass | none |
| S6 sales, CRM, point of sale | #42 | `slice/s6-sales-crm-pos` | `slice/s5-inventory-mrp` | pass | none |
| S7 people, projects, operations | #43 | `slice/s7-people-project-operations` | `slice/s6-sales-crm-pos` | pass | 1: `apps/api` `nest build` ran out of heap at 4 GB; `build` script now sets `--max-old-space-size=8192` (984f4c5) |
| S8 website, marketing, events | #44 | `slice/s8-website-marketing-events` | `slice/s7-people-project-operations` | pass | 1: nine migration-replay tests timed out at bun's 5 s default; `test:integration` now uses `--timeout 60000` (4f86071), verified by CI only |
| S9 payment integrations | #45 | `slice/s9-payment-delivery-integrations` | `slice/s8-website-marketing-events` | pass | none |
| S10 localization | #46 | `slice/s10-localization` | `slice/s9-payment-delivery-integrations` | pass (final status in section 9) | none |

"pass" means the checks "Detect changed surfaces" and "Format, lint, boundaries, typecheck, test, build". The check "Devin Review"
reports pass but skipped the review (trial expired, no credits); it was ignored as instructed. All ten PRs are open. All ten
independent slice reviews returned APPROVED. The two CI fixes (S7, S8) sit in the stack and flow into later slices.

## 2. Tables

Reported missing: 818 tables (`missing-tables-report.csv`). "New tables" adds the ADR 0006 sidecars, which the report does not list.

| Slice | Reported missing | Ported (with id + relation) | Remaining: tier 10+ deferred | Remaining: tax-blocked or FK-dependent | Remaining: other | Sidecars | New tables in schema |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| S1 | 51 | 49 (42 + 7) | 0 | 0 | 2 test fixtures | 8 | 57 |
| S2 | 104 | 104 (74 + 30) | 0 | 0 | 0 | 44 | 148 |
| S3 | 4 | 4 (2 + 2) | 0 | 0 | 0 | 3 | 7 |
| S4 | 69 | 52 (34 + 18) | 2 | 15 (11 blocked + 4 FK-dependent) | 0 | 24 | 76 |
| S5 | 86 | 65 (32 + 33) | 20 | 1 | 0 | 33 | 98 |
| S6 | 134 | 69 (34 + 35) | 63 | 2 | 0 | 23 | 92 |
| S7 | 129 | 109 (71 + 38) | 17 | 1 | 2 absent from the live capture | 42 | 151 |
| S8 | 160 | 76 (54 + 22) | 84 | 0 | 0 | 44 | 120 |
| S9 | 0 | 0 | 0 | 0 | 0 | 32 | 32 |
| S10 | 81 | 8 (6 + 2) | 72 | 1 | 0 | 26 | 34 |
| **Total** | **818** | **536** | **258** | **20** | **4** | **279** | **815** |

Check: 536 + 258 + 20 + 4 = 818. Ported is 65.5% of reported tables. 282 tables remain (280 reported tables plus the 2 S1 fixtures).
S9 owns no missing table: its work is 32 sidecars of payment provider columns. No `delivery_*` addon is assigned to S9 (S9 decision 5).

## 3. Columns

Counts follow each slice's own definition (report rows, excluding ids and audit pairs), so the total is approximate.
Reasons a report row is not ported: already stored under another name or on an existing column, not in the live capture,
a computed or related field with no storage, or the Odoo audit columns replaced by `created_at` / `updated_at`.

| Slice | Report rows | Ported | Deferred (tier 10+ addons) | Blocked (tax rule) | Already stored, absent from the capture, or not stored |
| --- | ---: | ---: | ---: | ---: | --- |
| S1 | 378 | 286 (256 in new tables, 16 on core tables, 14 in sidecars) | 0 | 0 | rest: 76 renamed, 12 fixtures, 3 audit or misfiled, 1 `selection_add` |
| S2 | 711 (+24 found beyond the report) | 714 | 0 | 0 | 21 (5 audit, 9 already stored, 7 absent from the capture) |
| S3 | 45 | 15 (+4 link columns) | 0 | 0 | 28 renamed, 2 duplicate rows |
| S4 | 661 | 556 | 24 | 61 (56 on 5 blocked models, 5 pointing at them) | 20 |
| S5 | 658 | 541 (360 + 113 + 68 on existing stock tables) | 103 | 1 | 13 |
| S6 | 996 | 485 (422 + 63) | 505 | 3 | 3 already stored |
| S7 | 1,127 | 804 | 252 | 0 | 71 (58 not stored, 13 already stored) |
| S8 | 1,272 | 612 | 656 | 0 | 4 |
| S9 | 129 | 97 | 9 | 0 | 23 (`payment_provider.code`, selection extended only) |
| S10 | 1,204 | 78 | 1,109 | 12 | 5 |
| **Total** | | **about 4,190** | **2,658** | **77** | |

The remaining 2,658 deferred columns and 258 deferred tables wait on one decision: tier numbering (section 6, item 1).

## 4. DIFF.md entries

Each slice added one section "Port stack: slice SN, ..." to `docs/DIFF.md` with a row per difference, its status and its evidence.
Rows: S1 19, S2 20, S3 12, S4 15, S5 13, S6 14, S7 12, S8 12, S9 11, S10 13. Total 141 rows in 10 sections.
Topics that recur: new tables, tier 10+ deferral, tax-blocked and FK-dependent tables, renamed columns (physical names), selections
closed as CHECK or left open, `models.Constraint` copied as CHECK, ORM-only constraints not ported, trigram and expression
indexes not ported, sidecars, defaults, behavior not verified. Unknown behavior is marked unknown, not asserted as parity.

## 5. Blocked items

### Tax-blocked tables and FK-dependent tables (20)
The text of the rule (`rule:prisma:no-runtime-statutory-config`) was not found in any repository, so these were skipped, not guessed.
The brief expected 12 blocked + 12 FK-dependent; the slices found 20 in total by reading the sources.
- S4 (15): models `account_tax`, `account_tax_group`, `account_fiscal_position`, `account_fiscal_position_account`, `account_tax_repartition_line`;
  join tables `account_account_tag_account_tax_repartition_line_rel`, `account_account_tax_default_rel`, `account_fiscal_position_account_tax_rel`,
  `account_fiscal_position_res_country_state_rel`, `account_tax_alternatives`, `account_tax_filiation_rel`; FK-dependent join tables
  `account_move_line_account_tax_rel`, `account_reconcile_model_line_account_tax_rel`, `product_taxes_rel`, `product_supplier_taxes_rel`.
- S5 (1): `account_tax_purchase_order_line_rel`.
- S6 (2): `account_fiscal_position_pos_config_rel` (blocked by inference from its name and the report flag), `account_tax_pos_order_line_rel`.
- S7 (1): `expense_tax`.
- S10 (1): `account_payment_withholding_line`. Four more FK-dependents (`l10n_ar_partner_tax`, `l10n_gr_edi_preferred_classification`, `l10n_in_ewaybill`,
  `l10n_ph_discount_privilege`) are also deferred for tier. The slice summary says 3 FK dependents; 5 were found.
- Columns: 77, including 11 `account_tax` columns from S10 localization addons, `account_move.fiscal_position_id`, 4 on `account_move_line`,
  `purchase_order.fiscal_position_id`, and fiscal position columns on `pos_config`, `pos_order`, `pos_preset`.

### Tier 10+ deferral (258 tables, 2,658 columns)
Prisma applies migration directories in text order, so `t10_*` sorted before `t2_*`. S11 zero-padded the tiers (`t02_`), which removes that problem; the deferral itself stays until each addon is ported.
Every addon at tier 10 or above was deferred in S4 to S10: S4 2 tables, S5 20, S6 63 (`sale*`, `delivery_*`, `repair_*`, `pos_restaurant`...),
S7 17 (`hr_holidays`, `hr_attendance`, `sale_timesheet`, `pos_hr`), S8 84, S10 72. Consequences: no sales order, order line, carrier,
leave or attendance storage yet, and Vietnam localization (`l10n_vn`, tier 10) is not stored.

### Other
- S1: two test fixtures `html_editor_converter_test` and `_sub` skipped.
- S7: `hr_employee_category_res_users_rel` and `res_partner_bank_res_users_rel` are listed by the report but not in the live database.
- No slice hit a boundary-rule problem with `packages/README.md`. No slice is blocked as a whole, and no `BLOCKED.md` exists for any slice.

## 6. Open decisions (need the user)

Carried forward from `s1/decisions.md`:
1. **Test fixture models** (`html_editor.converter.test`, `.sub`, 11 + 1 columns). Skipped. Port them only if parity of the full table set matters more than keeping fixtures out of production.
2. **Secret storage (K05, K15).** Resolved by Q2 (ADR 0009): 66 secret columns hold application-layer ciphertext, guarded by a CHECK. Lookup tokens (`access_token`, `invite_token`) stay plain and remain open. The encryption code is not written yet.
3. **Tier numbers above 9.** Resolved in S11: tiers are zero-padded (`t02_`) and the undeployed directories were renamed.
4. **Sidecar cascade semantics.** `AttachmentOriginal` and `ModelFieldSerialization` cascade only the sidecar row; Odoo's `ondelete=cascade` also deletes the dependent
   row. A service must delete it, or the column moves into the core table (forbidden for addon columns by ADR 0006). Deleting only a sidecar row leaves the owner with unset addon columns (S2 decision 5).
5. **`Company.email` and `.phone`.** Plain nullable copies with no sync (Odoo stores related fields). Alternative: drop them and read through the partner.
6. **Audit columns.** `create_uid` / `write_uid` are not stored (as in S0). Only `UserLog` and `PasskeyKey` keep a `user_id`. S8 decision 3 covers `survey_user_input.create_uid` and `mailing_filter.create_uid`.
7. **Boundary rules and tax-blocked tables.** Nothing to decide in S1. The tax rule text is the open item for the 20 tables above.
8. **Generator.** Resolved in the generator-decision file (section 8).

Added by later slices:
- Tax-configuration rule text and scope (S4 to S10).
- `res.users.settings.volumes.guest_id`: Odoo points at `res.partner`; ported as declared; alternative `MailGuest` (S2).
- Trigram indexes: ported by Q4 (`t00_base__pg_trgm` and nine `*__trigram_indexes` migrations, 27 indexes; see `docs/DIFF.md` "Port stack: Q4"). Expression indexes other than trigram (`account_move` `regexp_replace`, `mrp_workcenter_capacity` unique) remain unported.
- Open selections built from module constants (no CHECK). A later pass can close them (S2 decision 8; S3 closed `upc_ean_conv`).
- Mixin columns inline versus sidecar (S2 decision 3).
- Trailing-digit column names: the naming guard renames `gs1_separator_fnc1` to `_fnc_1`, `default_co2`, `private_street2`, `content_sub_section1`, and about 30 `l10n_*` columns (S3 decision 1, S7, S8, S10 decision 3). Resolved in S11: the guard accepts the Odoo digit spelling in the physical `@map`, and seven columns were restored (see DIFF.md, slice S11).
- Company-dependent `jsonb` columns and selections carry no shape CHECK (S4).
- Sidecars with `NOT NULL` columns (`CompanyStock`, `CompanyPointOfSale`, `SalesTeamCrm`, `ViewWebsite`, `WebsiteWebsite`) need a service to create the row with the owner row.
- `ON DELETE` actions come from `ondelete=` in the source and are tested only for a few keys.
- No reference database catalog diff was built for any slice, so constraint and index names are unverified against Odoo.
- S9 delivery: slice name says "delivery" but no `delivery_*` addon is assigned to it; it waits on tier numbering.
- S9: summary CSV says 126 arriving columns, the report has 129 rows; 3 rows not traced.
- S10: English-language support is a language-data matter, not part of this slice. Core stays clean (a test asserts no country columns on `Company` or `Partner`).
- S10 and S7 test helper changes (`withHistory`, `migration-history.ts`) touch shared test files outside the slice.
- Disposable database for `prisma migrate diff` needs `max_locks_per_transaction=4096` after about 156 migrations (local container only).
- CI: the S7 heap limit and the S8 test timeout fixes are workarounds. Whether the heap and timeout values should be reviewed is open.

Priority countries: China and United States are stored (S10), United Kingdom owns no column, Vietnam is not stored until the tier decision.

## 7. Verification evidence

Each slice commit records its gate on `postgres:19`: `prisma generate`, `bun fmt`, `bun lint`, `bun lint:boundaries`, `bun check`, `migrate deploy`,
`migrate diff --from-migrations ... --exit-code`, `test:integration` and `test`. Integration tests grew from 227 (S2) to 292 (S10) with 26 unit tests.
Reviews did not re-run suites. Not claimed: constraint and index names against a real Odoo catalog, data-level parity of renamed columns.

## 8. Generator choice and repetition finding

Decision (`generator-decision.md`, taken after S2): a shared drafting tool kept outside the product tree, used from S2 on. No generator and no regeneration check in `packages/pkg-db`.
The committed result is ordinary hand-owned Prisma and SQL, and the existing drift gate keeps checking it.

| Measure | S1 (hand-written) | S2 (drafted) |
| --- | --- | --- |
| New models | 57 | 148 |
| New Prisma lines | 705 | about 1,820 |
| Mechanical share | 44.5% | 63.6% |
| Judgment input | the whole file | `s2/overrides.py`, 172 lines |
| Generated SQL | Prisma diff plus 35 hand CHECKs | Prisma diff plus 98 CHECKs |

S1 measured about 5 repeated lines per model (about 4,000 lines over S2 to S10). Sidecars and link tables rose from 15 of 57 models in S1 to 74 of 148 in S2.
Reasons not to commit a generator: its inputs (`odoo-old`, the live capture) are not in the repository, so CI cannot rerun it; files are edited by hand after porting;
Prisma already generates the SQL; it would add a build step and a Python toolchain question under `packages/README.md`.
The tool lives in `tools/` (local workflow notes, not committed), each slice keeps its judgment in `sN/overrides.py`. Unverified: no unit test for the tool; selections built from constants are emitted open.
Revisit if a slice shows under about 40% mechanical output, or the inputs move into the repository.

## 9. CI at report time

All ten PRs passed. The report commit lands on the S10 branch (PR #46); its own CI result is recorded in the PR checks, not in this file.

## Port stack part 2: tier 10 and above

Sources: `sNN/counts.md` (local workflow notes, not committed), `pr.json` and `decisions.md` for S14 to S24. Totals are sums of the per-slice tables. Part 1 is sections 1 to 9 above.
The report commit lands on the S24 branch (`slice/s24-l10n-asia-middle-east-africa`, PR #61). Its own CI result is recorded in the PR checks, not in this file.

### 1. Pull requests

Each PR is based on the previous slice branch (a stack). None is merged.

| Slice | Family | Addons | PR | Base |
| --- | --- | ---: | --- | --- |
| S11 | tier padding (context) | | #48 | `slice/s10-localization` |
| S12 | pg_trgm (context) | | #49 | `slice/s11-tier-padding` |
| S13 | secrets ADR (context) | | #50 | `slice/s12-pg-trgm` |
| S14 | purchase-mrp-stock-accounting | 16 | #51 | `slice/s13-secrets-adr` |
| S15 | sales | 20 | #52 | `slice/s14-purchase-mrp-stock-accounting` |
| S16 | delivery-repair | 5 | #53 | `slice/s15-sales` |
| S17 | hr-time-skills | 10 | #54 | `slice/s16-delivery-repair` |
| S18 | pos | 29 | #55 | `slice/s17-hr-time-skills` |
| S19 | website-commerce | 15 | #56 | `slice/s18-pos` |
| S20 | website-community-events | 17 | #57 | `slice/s19-website-commerce` |
| S21 | l10n-vietnam | 4 | #58 | `slice/s20-website-community-events` |
| S22 | l10n-europe | 51 | #59 | `slice/s21-l10n-vietnam` |
| S23 | l10n-americas | 14 | #60 | `slice/s22-l10n-europe` |
| S24 | l10n-asia-middle-east-africa | 45 | #61 | `slice/s23-l10n-americas` |

`pr.json` records the base only for S16, S18, S19, S21, S22 and S23. The other bases come from `gh pr view`. The `pr.json` files of S14, S15, S17, S20 and S24 hold only the number and URL.

### 2. Tables: ported against remaining

| Slice | Deferred | Ported (id) | Ported (relation) | Skipped (tax, Q6) | Sidecars (ADR 0006) | New tables |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| S14 | 22 | 8 | 14 | 0 | 39 | 61 |
| S15 | 29 | 10 | 17 | 2 | 50 | 77 |
| S16 | 14 | 6 | 8 | 0 | 22 | 36 |
| S17 | 12 | 9 | 3 | 0 | 25 | 37 |
| S18 | 20 | 7 | 13 | 0 | 65 | 85 |
| S19 | 42 | 20 | 22 | 0 | 32 | 74 |
| S20 | 47 | 34 | 13 | 0 | 38 | 85 |
| S21 | 1 | 1 | 0 | 0 | 11 | 12 |
| S22 | 28 | 23 | 4 | 1 | 97 | 124 |
| S23 | 11 | 9 | 0 | 2 | 35 | 44 |
| S24 | 32 | 21 | 6 | 5 | 90 | 117 |
| Total | 258 | 148 | 100 | 10 | 504 | 752 |

258 deferred tables of tier 10 and above: 248 ported, 10 remaining. Ported 248 plus 504 sidecar tables gives 752 new tables. Absent from the live capture: 0 tables in every slice.
The tier>=10 deferral is not at zero. The 10 remaining tables are all tax-linked (Q6):

| Slice | Table | Reason |
| --- | --- | --- |
| S15 | `account_tax_sale_order_line_rel`, `account_tax_sale_order_template_line_rel` | relation tables with an end on `account_tax` |
| S22 | `l10n_gr_edi_preferred_classification` | FK-dependent: required `fiscal_position_id` |
| S23 | `l10n_ar_afip_reponsibility_type_fiscal_pos_rel` | end on `account_fiscal_position` |
| S23 | `l10n_ar_partner_tax` | FK-dependent: required `tax_id` to `account_tax` |
| S24 | `account_tax_stock_move_rel`, `account_move_line_l10n_ph_original_tax_rel`, `sale_order_line_l10n_ph_original_tax_rel` | relation tables with an end on `account_tax` |
| S24 | `l10n_ph_discount_privilege`, `l10n_ph_discount_privilege_product_category_rel` | FK-dependent: optional `fiscal_position_id`, skipped as a whole per the family note |

These come on top of the 20 tax-blocked tables and 77 tax-blocked columns of part 1, which no slice touched. No item is blocked by an FK dependency other than on a tax table, and no stage was blocked.

### 3. Columns: ported against remaining

| Slice | Report rows | In new table | In sidecar | Already stored | Not in capture | Tax-linked | Columns of skipped table | Other |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| S14 | 138 | 59 | 69 | 9 | 1 | 0 | 0 | 0 |
| S15 | 237 | 134 | 94 | 4 | 2 | 1 | 0 | 2 |
| S16 | 110 | 69 | 40 | 1 | 0 | 0 | 0 | 0 |
| S17 | 225 | 130 | 80 | 12 | 3 | 0 | 0 | 0 |
| S18 | 215 | 32 | 177 | 6 | 0 | 0 | 0 | 0 |
| S19 | 231 | 106 | 120 | 2 | 2 | 0 | 0 | 1 |
| S20 | 396 | 310 | 67 | 8 | 2 | 0 | 0 | 9 |
| S21 | 40 | 4 | 34 | 1 | 1 | 0 | 0 | 0 |
| S22 | 520 | 148 | 321 | 16 | 8 | 20 | 7 | 0 |
| S23 | 131 | 33 | 69 | 0 | 1 | 22 | 6 | 0 |
| S24 | 418 | 119 | 266 | 3 | 6 | 17 | 7 | 0 |
| Total | 2,661 | 1,144 | 1,337 | 62 | 26 | 60 | 20 | 12 |

Ported 2,481 (1,144 + 1,337). Not ported 180: 62 already stored by an existing model (selection values only, or redeclared), 26 absent from the live capture (computed or non-stored fields such as `res_partner.invoice_edi_format`),
60 tax-linked, 20 columns of the skipped tax-dependent tables, and 12 "other". "Other" is S15 `sale_order.create_date` (stored as `created_at`) and the non-stored `sale_order.expected_date`,
S19 `crm_reveal_view.create_date` (audit column), and S20's 9 redeclared audit columns (`created_at` and `updated_at` already stored, `create_uid` and `write_uid` not stored by design).
The 80 tax items (60 tax-linked columns and 20 columns of skipped tables) are the only remaining deferral. They are the Q6 items, blocked until the tax package exists. The tax-linked columns:
S15 `sale_order.fiscal_position_id`; S22 18 on `account_tax`, `res_company.l10n_it_edi_doi_tax_id`, `l10n_it_edi_doi_fiscal_position_id`; S23 18 on `account_tax`, 3 on `account_tax_group`, 1 on `account_fiscal_position`;
S24 16 on `account_tax`, `l10n_in_ewaybill.fiscal_position_id`. The 77 tax-blocked columns of part 1 are untouched.

The 9 `pos_*` columns deferred from S9 (`pos_adyen` 6, `pos_mollie` 2, `pos_stripe` 1) are ported: S18 counts them in its 177 sidecar columns and matches them to `s9/report.json`. Remaining: 0.
`l10n_vn` (S21, PR #58): 40 report rows. 4 are in the new table `l10n_vn_edi_viettel_sinvoice_symbol` and 34 in sidecars. 1 is already stored (`res_partner_bank.proxy_type`, the addon only adds selection values).
1 is not in the capture (`res_partner.invoice_edi_format`, computed; `invoice_edi_format_store` is already stored). Remaining: 0 tables, 0 columns, nothing tax-linked.

Other S14 and later notes: `res_company.stock_account_production_cost_id` (S14) and two S15 `res_company` accounts are not in the live capture. 7 `pdp_*` columns of `account_peppol_response` belong to `l10n_fr_pdp` (the l10n-europe family, S22).
S19 left 16 website mixin columns of three tables unported (see section 6). S15 left 41 columns declared by later addons to those slices.

### 4. Checks, indexes and secrets

| Item | After S24 |
| --- | --- |
| Integration tests (`test:integration`) | 391 pass (359 at S20, 366 at S21, 374 at S22, 382 at S23) |
| Unit tests (`test`) | 27 pass |
| ADR 0009 secret columns | 118 in 71 `__z_secret_ciphertext` migrations (67 in 38 at S14, 88 in 53 at S18, 103 in 62 at S22) |
| Trigram indexes (Q4) | 37 (28 after S15, 29 after S16, 34 after S19, 35 after S22, 36 after S23) |
| Migrations added per slice | S14 17, S15 20, S16 6, S18 42, S19 16, S22 53, S23 14, S24 48 (S17, S20 and S21 not restated here: see their `counts.md`) |

### 5. docs/DIFF.md entries per stage

Each stage added one section to `docs/DIFF.md`, headed `Port stack: slice SNN, <family>`, with status per row and evidence:

| Stage | DIFF.md section |
| --- | --- |
| S14 | `Port stack: slice S14, purchase-mrp-stock-accounting (migrations t10_ to t14_, 16 addons)` |
| S15 | `Port stack: slice S15, sales (migrations t10_ to t14_, 20 addons)` |
| S16 | `Port stack: slice S16, delivery-repair (migrations t11_ and t12_, 5 addons)` |
| S17 | `Port stack: slice S17, hr-time-skills (migrations t10_, t11_ and t14_, 10 addons)` |
| S18 | `Port stack: slice S18, pos (migrations t10_, t11_ and t12_, 29 addons)`, 13 rows |
| S19 | `Port stack: slice S19, website-commerce (migrations t10_ to t14_, 15 addons)` |
| S20 | `Port stack: slice S20, website-community-events (migrations t10_ to t15_, 17 addons)` |
| S21 | `Port stack: slice S21, l10n-vietnam (migrations t10_ to t12_, 4 addons)` |
| S22 | `Port stack: slice S22, l10n-europe (migrations t10_ to t13_, 51 addons)` |
| S23 | `Port stack: slice S23, l10n-americas (migrations t10_ to t13_, 14 addons)` |
| S24 | `Port stack: slice S24, l10n-asia-middle-east-africa (migrations t10_ to t13_, 45 addons)` |

### 6. Open decisions

1. **Tax rule text (Q6).** 10 tables and 80 columns of tier 10 and above, plus the 20 tables and 77 columns of part 1, wait for the tax package (separate session, ticket after the research and challenge step).
   S24 asks one product question: `l10n_ph_discount_privilege` has only one tax-linked column (`fiscal_position_id`). Porting it without that column would keep its other 6 columns and change behavior against the family note. Not done.
2. **Lookup-token storage (ADR 0009 rule 7).** Tokens stay plain: `purchase_order.access_token`, `sale_order.access_token`, `slide_channel.access_token`, `product_feed.access_token`, `pos_*` `viva_com_webhook_verification_key` (S18 asks whether this is too lenient).
   Whether `*_token` columns are ciphertext or lookup is judged per column. S24 treats `l10n_eg_edi_thumb_drive.access_token`, `l10n_eg_edi_pos_access_token` and `l10n_pk_edi_pos_token` as credentials (ciphertext). The application-layer encryption code is not written.
3. **Q4 leftovers.** S19 did not port 5 fuzzy-search GIST indexes (`models.Index`, only with `pg_trgm`); whether the reference database has them is unknown. Partial index `res_partner (country_id, grade_id) WHERE is_published` is not ported.
4. **Indexes and keys that span a sidecar and its owner table (not ported, no ticket).** S15 `sale_service` index, S17 two `account_analytic_line` partial indexes, S20 three cross-table CHECKs (`slide_channel._product_id_check`, `slide_slide._check_survey_id`, `_check_certification_preview`),
   S22 `account_move (l10n_pl_edi_number, company_id, move_type)` and the partial unique and exclusion constraints on `account_edi_proxy_client_user`, S23 two partial unique indexes on `account_move`, S24 `_unique_identification_l10n_my_edi`.
   Options: a trigger, or the column in the owner table (ADR 0006 forbids this by default).
5. **Mixin columns (S19).** 16 website mixin columns of `product_public_category`, `website_checkout_step` and `res_partner_tag` are not ported; S20 found the same kind in the live capture and ported 87. Whether the S19 tables carry them was not checked.
6. **Table naming.** New tables use Odoo names, older tables keep PascalCase (S14). Unifying them needs a forward migration (not requested).
7. **Open selections.** Selections extended by `selection_add` or built in code have no CHECK (for example `delivery_carrier.delivery_type`, `qty_delivered_method`, `stock_landed_cost.target_model`, S23 `internal_type`).
8. **Other.** Physical FK names longer than 63 characters differ from Odoo's (S15). `@api.constrains` rules are not ported in any slice. S22 and S24 found `res_partner.invoice_edi_format` (computed) unported; whether the stored column accepts `vn_sinvoice` is unknown (S21).
   `migration-history-tier10.ts` approaches the 300-line lint limit (S14). `rerun.sh` needs a postgres with `max_locks_per_transaction=4096` (S14 to S24). The drafting tool has no unit test.
   No stage was blocked and no stage was split; `families.json` is unchanged.

### 7. Verification

The S24 gate (`test:integration` 391 pass, `test` 27 pass) is recorded in `s24` (local workflow notes, not committed). The gate result of this docs-only commit is in its commit message.
