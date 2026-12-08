# Differential capture for pkg-tax

`capture.sh` builds a Docker image, starts a disposable PostgreSQL and installs Odoo 20 `account` in an empty database. It uses `capture.py` only for the `tracer` scope; other scopes pipe their scope-specific scripts and shared helpers to `odoo-bin shell`. Outputs are `tests/vectors/<scope>.json`. Capture is not run in CI.

```
ODOO_OLD=<odoo-old checkout at the recorded commit> packages/pkg-tax/scripts/capture.sh [scope...]
bun fmt
```

## Scopes

`capture.sh` takes scope names (`tracer` by default, or `all`). The image is built and `account` is installed once; each scope then runs against the same database and rolls back.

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

`tracer` is version 1; the scopes up to `base-propagation` are version 2. `round-globally`, `multi-currency`, `tax-totals` and `cash-rounding` are version 3 (`kind: document`): whole documents of base lines, with the tax details of every line from `_add_tax_details_in_base_lines` and `_round_base_lines_tax_details`, and `compute_all` numbers for the single-line cases. `tax-totals` and `cash-rounding` also record the whole `_get_tax_totals_summary` result (Odoo's keys, local ids for taxes, tax groups and currencies) with the tax groups and the cash rounding of each case. A group in `input.taxes` carries its `children` in full, and the list keeps the duplicates that were passed to `compute_all` (a tax passed twice, or a child also passed on its own). Each seed is fixed once and recorded in the header. `SEED` overrides it for a one-off experiment, not for committed vectors. `repartition`, `reverse-charge` and `tags` are version 4 (`kind: accounting`): `compute_all` on taxes with repartition lines, one output entry per repartition line with its account, tags, subsequent taxes and reverse-charge flag, plus `base_tags` and `total_void`. `capture-accounting-common.py` creates four accounts, twelve tax tags, four product tags and four products once per run; their names are the ids written to the vectors (`acc_tax_payable`, `tag_01`, `ptag_01`), so a recapture does not depend on database ids. Repartition line ids are local integers in database id order. The taxes are flushed and read back before `compute_all`, so their repartition lines come in `_order` as in production. In the later scopes the company's `account_price_include` is set before each case's taxes are created, because the `price_include` field is a non-stored compute that does not depend on the company.

## Tax option capture

`capture-tax-options.sh` is separate from the scope table above and is not run in CI. Its
default `us` scope installs Odoo 20 `account` and `l10n_us_account` (the US chart), then writes
`tests/vectors/tax-options-us.json` with the `__keep_zero_line` flag of every tax repartition
grouping key, as the installed override and as the core `account` implementation compute it,
and the tax lines `_prepare_tax_lines` keeps.

The `withholding` scope additionally installs `l10n_account_withholding_tax` and writes
`tests/vectors/tax-options-withholding.json`. It captures tax details and grouping-key flags
with neither override, each override alone, and both together; each disabled override is
bypassed through its own `super()` in Odoo's model MRO. It covers absent, false, and true
base-line flags, mixed and grouped taxes, fixed and zero withholding, and per-line flags.

The `pt` scope installs `account` and `l10n_pt` with the Portuguese chart and writes
`tests/vectors/tax-options-pt.json`. For each case it captures the installed overrides and
their core `super()` implementations, observing the mode received by both rounding methods.
The cases cover PT and ES fiscal countries, both company rounding methods, included and
excluded taxes, multiple lines, negative values, refunds, discounts, and a foreign currency.
The `ar` scope installs `l10n_ar_withholding` and its shared withholding dependency on
an AR company, and writes `tests/vectors/tax-options-ar.json`. Each override is enabled
or bypassed through its own `super()` in Odoo's model MRO. It records real move-line,
dictionary and absent source records, foreign taxes, overridden source tax lists,
group children, and the retained tax lines. Two-line cases exercise grouping when only
one source record makes the AR zero-line flag true, in both orders.

```
ODOO_OLD=<odoo-old checkout at the recorded commit> packages/pkg-tax/scripts/capture-tax-options.sh
ODOO_OLD=<odoo-old checkout at the recorded commit> packages/pkg-tax/scripts/capture-tax-options.sh withholding
ODOO_OLD=<odoo-old checkout at the recorded commit> packages/pkg-tax/scripts/capture-tax-options.sh pt
ODOO_OLD=<odoo-old checkout at the recorded commit> packages/pkg-tax/scripts/capture-tax-options.sh ar
```

## What is pinned

| Input                  | How it is fixed                                                                                                          |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Odoo source            | commit `67611077d3ee…`; the script refuses another commit or local modifications                                         |
| Python base image      | `python:3.12-slim-bookworm` by digest                                                                                    |
| PostgreSQL image       | `postgres:19` by digest                                                                                                  |
| apt packages           | dated `snapshot.debian.org` archive (`SNAPSHOT` build arg) and an exact version for each top-level package               |
| pip packages           | `requirements.txt` from the Odoo checkout, installed under `pip-constraints.txt` (the `pip freeze` of the capture image) |
| Random cases           | `random.Random(seed)`; each scope uses the generator named in its row above.                                             |

The vector header records `imageInputsSha256`, the SHA-256 of the Dockerfile, `pip-constraints.txt` and `requirements.txt` as built. It also records the local `dockerImageId`, for information only.

## Limits

The image is reproducible in its inputs, not bit for bit. A rebuild gives a new image ID because layer timestamps differ, so the ID is not a reproducibility check.

- No `--require-hashes`: pip downloads are pinned by version, not by file hash.
- The build depends on `snapshot.debian.org` and PyPI still serving the pinned versions.
- Transitive apt dependencies follow the snapshot, not an explicit version. Four transitive packages (`linux-libc-dev`, `patch`, `zlib1g`, `zlib1g-dev`) are older in the snapshot than in the image that first produced the vectors. The vectors were recaptured on the pinned image and matched number for number.
- Editing `capture.py` does not change the header. A generator change needs a new generator name.
