# Differential capture for pkg-tax

`capture.sh` builds a Docker image, starts a disposable PostgreSQL, installs Odoo 20 `account` in an empty database and runs `capture.py` in `odoo-bin shell`. The output is `tests/vectors/<scope>.json`. It is not run in CI.

```
ODOO_OLD=<odoo-old checkout at the recorded commit> packages/pkg-tax/scripts/capture.sh [scope...]
bun fmt
```

## Scopes

`capture.sh` takes scope names (`tracer` by default, or `all`). The image is built and `account` is installed once; each scope then runs against the same database and rolls back. The `formula-*` scopes need `account_tax_python`, so they run in a second database (`capture_formula`, installed with `-i account,account_tax_python`), created only when such a scope is requested; the other scopes keep the account-only database.

| Scope            | Scripts piped to `odoo-bin shell`          | Generator              | Seed     | Output                           |
| ---------------- | ------------------------------------------ | ---------------------- | -------- | -------------------------------- |
| `tracer`         | `capture.py`                               | `tracer-random-v1`     | 20260101 | `tests/vectors/tracer.json`      |
| `price-included` | `capture-common.py`, `capture-price-included.py` | `price-included-random-v1` | 20260168 | `tests/vectors/price-included.json` |
| `groups`         | `capture-common.py`, `capture-groups.py`   | `groups-random-v1`     | 20260169 | `tests/vectors/groups.json`      |
| `base-propagation` | `capture-common.py`, `capture-base-propagation.py` | `base-propagation-random-v1` | 20260170 | `tests/vectors/base-propagation.json` |
| `round-globally` | `capture-common.py`, `capture-document-common.py`, `capture-document-generators.py`, `capture-round-globally.py` | `round-globally-random-v1` | 20260171 | `tests/vectors/round-globally.json` |
| `multi-currency` | `capture-common.py`, `capture-document-common.py`, `capture-document-generators.py`, `capture-multi-currency.py` | `multi-currency-random-v1` | 20260172 | `tests/vectors/multi-currency.json` |
| `tax-totals` | `capture-common.py`, `capture-document-common.py`, `capture-document-generators.py`, `capture-totals-common.py`, `capture-tax-totals.py` | `tax-totals-random-v1` | 20260173 | `tests/vectors/tax-totals.json` |
| `cash-rounding` | `capture-common.py`, `capture-document-common.py`, `capture-document-generators.py`, `capture-totals-common.py`, `capture-cash-rounding.py` | `cash-rounding-random-v1` | 20260174 | `tests/vectors/cash-rounding.json` |
| `repartition` | `capture-common.py`, `capture-accounting-common.py`, `capture-repartition.py` | `repartition-random-v1` | 20260175 | `tests/vectors/repartition.json` |
| `reverse-charge` | `capture-common.py`, `capture-accounting-common.py`, `capture-reverse-charge.py` | `reverse-charge-random-v1` | 20260176 | `tests/vectors/reverse-charge.json` |
| `tags` | `capture-common.py`, `capture-accounting-common.py`, `capture-tags.py` | `tags-random-v1` | 20260177 | `tests/vectors/tags.json` |
| `cash-basis` | `capture-common.py`, `capture-accounting-common.py`, `capture-cash-basis.py` | `cash-basis-random-v1` | 20260178 | `tests/vectors/cash-basis.json` |
| `aggregate` | `capture-common.py`, `capture-document-common.py`, `capture-document-generators.py`, `capture-accounting-common.py`, `capture-aggregate.py` | `aggregate-random-v1` | 20260179 | `tests/vectors/aggregate.json` |
| `fpos-mapping` | `capture-fpos-common.py`, `capture-fpos-mapping.py` | `fpos-mapping-random-v1` | 20260180 | `tests/vectors/fpos-mapping.json` |
| `fpos-matching` | `capture-fpos-common.py`, `capture-fpos-matching-base.py`, `capture-fpos-matching.py` | `fpos-matching-random-v1` | 20260181 | `tests/vectors/fpos-matching.json` |
| `formula-check` | `capture-formula-common.py`, `capture-formula-check.py` | `formula-check-random-v1` | 20260182 | `tests/vectors/formula-check.json` |
| `formula-eval` | `capture-formula-common.py`, `capture-formula-eval.py` | `formula-eval-random-v1` | 20260183 | `tests/vectors/formula-eval.json` |

`tracer` is version 1; the scopes up to `base-propagation` are version 2. `round-globally`, `multi-currency`, `tax-totals` and `cash-rounding` are version 3 (`kind: document`): whole documents of base lines, with the tax details of every line from `_add_tax_details_in_base_lines` and `_round_base_lines_tax_details`, and `compute_all` numbers for the single-line cases. `tax-totals` and `cash-rounding` also record the whole `_get_tax_totals_summary` result (Odoo's keys, local ids for taxes, tax groups and currencies) with the tax groups and the cash rounding of each case. A group in `input.taxes` carries its `children` in full, and the list keeps the duplicates that were passed to `compute_all` (a tax passed twice, or a child also passed on its own). Each seed is fixed once and recorded in the header. `SEED` overrides it for a one-off experiment, not for committed vectors. `repartition`, `reverse-charge` and `tags` are version 4 (`kind: accounting`): `compute_all` on taxes with repartition lines, one output entry per repartition line with its account, tags, subsequent taxes and reverse-charge flag, plus `base_tags` and `total_void`. `capture-accounting-common.py` creates four accounts, twelve tax tags, four product tags and four products once per run; their names are the ids written to the vectors (`acc_tax_payable`, `tag_01`, `ptag_01`), so a recapture does not depend on database ids. Repartition line ids are local integers in database id order. The taxes are flushed and read back before `compute_all`, so their repartition lines come in `_order` as in production. `cash-basis` is version 4 too, with `on_payment` taxes and their transition account, `include_caba_tags` per case, and `analytic`, `taxExigibility` and `cashBasisTransitionAccountId` recorded on each tax (`EXTRA_TAX_FIELDS`, off for the three earlier scopes so their files do not change). `aggregate` is version 5 (`kind: document`): documents whose base lines carry a partner, an account, an analytic distribution and a product, run through `_add_tax_details_in_base_lines`, `_round_base_lines_tax_details` and `_add_accounting_data_in_base_lines_tax_details`, then `_aggregate_base_lines_tax_details` and `_aggregate_base_lines_aggregated_values` grouped by the accounting grouping key of the first and of the last repartition line of each tax data. Partners (`partner_1`), analytic accounts (`ana_1`, keys of the distribution) and accounts are symbolic names. In the later scopes the company's `account_price_include` is set before each case's taxes are created, because the `price_include` field is a non-stored compute that does not depend on the company.

## What is pinned

| Input                  | How it is fixed                                                                                                          |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Odoo source            | commit `67611077d3ee…`; the script refuses another commit or local modifications                                         |
| Python base image      | `python:3.12-slim-bookworm` by digest                                                                                    |
| PostgreSQL image       | `postgres:19` by digest                                                                                                  |
| apt packages           | dated `snapshot.debian.org` archive (`SNAPSHOT` build arg) and an exact version for each top-level package               |
| pip packages           | `requirements.txt` from the Odoo checkout, installed under `pip-constraints.txt` (the `pip freeze` of the capture image) |
| Random cases           | `random.Random(seed)`, generator name `tracer-random-v1`                                                                 |

The vector header records `imageInputsSha256`, the SHA-256 of the Dockerfile, `pip-constraints.txt` and `requirements.txt` as built. It also records the local `dockerImageId`, for information only.

## Limits

The image is reproducible in its inputs, not bit for bit. A rebuild gives a new image ID because layer timestamps differ, so the ID is not a reproducibility check.

- No `--require-hashes`: pip downloads are pinned by version, not by file hash.
- The build depends on `snapshot.debian.org` and PyPI still serving the pinned versions.
- Transitive apt dependencies follow the snapshot, not an explicit version. Four transitive packages (`linux-libc-dev`, `patch`, `zlib1g`, `zlib1g-dev`) are older in the snapshot than in the image that first produced the vectors. The vectors were recaptured on the pinned image and matched number for number.
- Editing `capture.py` does not change the header. A generator change needs a new generator name.

`fpos-mapping` is version 6 (`kind: fpos-mapping`): `account.fiscal.position.map_tax` and `map_account` with the computed `tax_map` and `account_map` of real records, 120 tax cases and 80 account cases. `capture-fpos-common.py` is self-contained (it does not use `capture-common.py`), so the other scopes are unaffected. Every value is read back after a flush and a cache reset; ids are symbolic (`tax_01`, `fp_01`, `acc_01`), numbered per case in creation order.

`fpos-matching` is version 6 too (`kind: fpos-matching`): `_get_fiscal_position`, `_get_first_matching_fpos` and `create` with raw zip values. Countries and states are `base` records named by code (`BE`, `AU-NSW`); companies (`co_main`, `co_parent`, `co_child`), country groups (`EU` for `base.europe`, `grp_01`), partners and positions (`fp_01`) are created per case. The two positions of the generic chart are archived first, so `search` only sees the positions of a case. VAT numbers are written with `no_vat_validation` and recorded as stored.

`gen-py-isdigit.py` is not a scope: it prints `lib/py-isdigit-table.ts` (the code points of Python's `str.isdigit()`). Run it in the pinned Python image, as its header shows.

`formula-check` is version 7 (`kind: formula-check`): the save-time check of `account_tax_python`. Each case records `account.tax._check_and_normalize_formula` (strip, `normalize_formula` with the real field predicate, then `check_formula` on the normalized text), `check_formula` alone, `normalize_formula` without a predicate, and the `formula_decoded_info` of a created `amount_type='code'` tax (the capture stops if the created tax and the direct call disagree). 143 pinned formulas (the cases of `account_tax_python/tests/test_taxes_computation.py`, every operator the validator names, the `ast.unparse` rules) and 120 formulas from a seeded lexical corpus; `tests/formula-lexical-corpus.ts` repeats the generator (same pools, same linear congruential generator, same seed) and the vector test fails if the texts differ. Odoo's English messages are mapped to typed codes (`capture-formula-common.py`); an unmapped message or any other exception stops the capture. Field lists are sorted (Odoo returns sets) and `fieldTable` records Odoo's `is_field_serializable` for every field read. Case ids are symbolic (`pinned_001`, `corpus_001`). The document is written with sorted keys. It needs the second database above; `modules` in the header is `['account', 'account_tax_python']`, so the old `modules == ['account']` assertions skip it (`tests/vector-files.ts`, `formulaFiles`).

`formula-eval` is version 8 (`kind: formula-eval`): `amount_type='code'` taxes mixed with percent, division and fixed taxes, run through the body of `account.tax.compute_all` with `product_uom_id` added (`compute_all` has no unit-of-measure argument; without a unit the real `compute_all` runs too and the capture stops if the two differ). Each case records the taxes with their stored formula and decoded info, the product and unit fields the formulas read (Odoo field type and stored value), the rounding method set on the company, and either the result or `{ok: false, error: {code}}` for the exception Odoo raised (an exception with no code stops the capture). nan, inf and -0.0 are the strings `nan`, `inf`, `-inf`, `-0.0`. 91 pinned cases (the `test_formula` formulas, None, bool and int results, zero division, errors, int-zero reverse charge) and 109 seeded random ones. The document is written with sorted keys.
