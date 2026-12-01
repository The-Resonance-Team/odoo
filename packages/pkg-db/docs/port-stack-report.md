# Port stack report: Odoo database layer, slices S1 to S10

Ten stacked PRs port the missing Odoo tables and columns into `packages/pkg-db`. Nothing is merged. The stack sits on
`docs/db-design-decisions` (PR #36) on `schema-rewrite` (PR #34) on `docs/canary-rule-exception` (PR #33) on `main`.
Sources for every number: `.agents/tasks/port-stack/sN/counts.md`, `decisions.md`, `review.md`, `pr.json`, and the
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
2. **Secret storage (K05, K15).** Stored as plain columns, as in Odoo (SMTP password and key, LDAP password, certificate passwords, IAP `account_token`, Microsoft tokens).
   API-key and TOTP `key` hold a hash. Policy still open. Extended by S2 (OAuth tokens, fetchmail password, `access_token`s), S4 (`refresh_token`) and S9 (provider API keys, HMAC keys, OAuth tokens).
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
The tool lives in `.agents/tasks/port-stack/tools/`, each slice keeps its judgment in `sN/overrides.py`. Unverified: no unit test for the tool; selections built from constants are emitted open.
Revisit if a slice shows under about 40% mechanical output, or the inputs move into the repository.

## 9. CI at report time

All ten PRs passed. The report commit lands on the S10 branch (PR #46); its own CI result is recorded in the PR checks, not in this file.
