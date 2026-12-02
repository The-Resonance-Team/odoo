# Sanitized reference evidence: provenance and reproduction

This directory publishes the sanitized evidence that `docs/DIFF.md` and the
storage maps cite. The files are schema metadata, synthetic scripts, and their
recorded output. They contain no data dump, business row, authentication record,
personal data, credential, or Odoo source body.

The historical `schema/snapshots/**` artifacts are **not** published. They hold
a full data dump and an Odoo database secret. Claims that rest only on those
artifacts stay marked as reported and unverified in
[`docs/DIFF.md`](../../../../docs/DIFF.md).

## Provenance and prerequisites

The original capture used a local, read-only Odoo Server 20 checkout and a
temporary Python environment. Those machine-specific locations are not part of
the portable procedure. Supply them as inputs at reproduction time.

| Provenance item  | Durable value                                                                                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Odoo source      | Read-only checkout at commit `67611077d3eee3553491e6e6a8afe5d538dbeb7b`; must contain `odoo-bin`, `addons/`, and `odoo/addons/`                              |
| Odoo runtime     | Python 3.13.1 with `requirements.txt` from that checkout installed                                                                                           |
| Reference server | Docker image pinned by digest `sha256:97fb53376be3e4fb1a8a61421daa69dcc3bf2fa39bda3259f5245f9a455af1a9`; server `PostgreSQL 17.12 (Debian 17.12-1.pgdg13+1)` |
| Rewrite target   | PostgreSQL 19. These captures are reference evidence only.                                                                                                   |
| Initialization   | `odoo-bin -d <fresh-db> --without-demo=True --no-http --stop-after-init -i <module list>`, with a separate temporary filestore and no external network       |

Prerequisites for any reproduction:

- `ODOO_SOURCE_DIR` — a clean, read-only source checkout at the pinned commit.
  Do not modify it.
- `ODOO_PYTHON` — a Python 3.13 interpreter or virtual environment with the
  checkout's `requirements.txt` installed. Do not install packages into the
  repository.
- `REPO_ROOT` — this evidence worktree root. The workspace must be outside both
  this root and `ODOO_SOURCE_DIR`.
- `WORK_DIR` — a path that does not exist yet. The procedure creates it under a
  fresh temporary root; it rejects symlink paths and existing files.
- A Docker daemon with the digest-pinned `postgres:17` image. Create a **new**
  container with a unique name, a unique run label, and a free host port for
  every run.
- Never attach to, reset, stop, inspect for reuse, or remove an existing
  container or database. The persistent `odoo-rewrite-stable` instance on
  `127.0.0.1:55432` is out of bounds; do not use that address or port.
- Do not install PostgreSQL on the host. Use a disposable container only.

## Published artifacts and checksums

SHA-256 values below were computed on the published copies. Each published
copy is byte-identical to its original in the capture directory, except
`oracle-synthetic-results.txt` as explained in the next section. The original
capture directory was a local temporary path and is not portable; these copies
are the durable record.

| Profile / purpose                       | Query script            | Recorded output              | SHA-256 of recorded output                                         |
| --------------------------------------- | ----------------------- | ---------------------------- | ------------------------------------------------------------------ |
| Stock location and lot                  | `stock-ref.sql`         | `stock-ref-pg17.txt`         | `82d95504453807e7f82f9230aba6b3f5916082bba710247f0ef71dfd57e12ac9` |
| Warehouse and storage category          | `wh-ref.sql`            | `wh-ref-pg17.txt`            | `acef4addb34447267ea69c51d0e0b8997c4ada68ac4daf5b393871c52494d532` |
| Package and quant                       | `quant-ref.sql`         | `quant-ref-pg17.txt`         | `e4b592315832b6d0f07f155779bb7c02ecd92d630bd1509509b0267743429f75` |
| Moves and move lines                    | `move-ref.sql`          | `move-ref-pg17.txt`          | `1f213b6d8058c0a83aaf36179d0a514bf033000198a7749f250ab7313b98637a` |
| Sales team                              | `salesteam-ref.sql`     | `salesteam-ref-pg17.txt`     | `2b62e17937b8254cd24f6c42dcd9cc19810a10893e391b37a0286fd1e53c2c18` |
| UTM and the `res_users.sale_team_id` FK | `utm-ref.sql`           | `utm-ref-pg17.txt`           | `a1a0729cb601f41c920e45eb52da42c511772e2d90715b178f973742b234ac09` |
| Mail foundation                         | `mail-reference.sql`    | `mail-reference-pg17.txt`    | `4ce7651abf5c27032e13fdce3dbace8b2838f021470bbf5e046bf12b3fcc567e` |
| Notification and activity               | `mail-ref2.sql`         | `mail-ref2-pg17.txt`         | `e28c228c43c2eae545393de1248627528c4d08ab3cd6b72f9b3deb384fb4c245` |
| Product                                 | `product-reference.sql` | `product-reference-pg17.txt` | `7edb8f2fb0011d5d9986ac6b1701e24a7dada70e168e73bfb87324c06fc4ff00` |

Related files: `product-reference.txt` is the earlier PostgreSQL 19 result,
and `product-reference-pg17-vs-pg19.diff` is its textual comparison with the
PostgreSQL 17 result. The PostgreSQL 19 minor version was not recorded, so that
comparison does not claim a specific PostgreSQL 19 release. Query-script
checksums are recorded in [`CHECKSUMS.sha256`](CHECKSUMS.sha256), which also
covers the scripts and synthetic files. Eight metadata captures were published
byte-identically but were not re-run in this worker; see
[`REPRODUCTION.md`](REPRODUCTION.md).

## Recovered oracle output

`oracle-synthetic-results.txt` was cited in `docs/DIFF.md` and
`schema-stock-map.md`, but the original file in the capture directory was
empty (0 bytes; SHA-256 of the empty string). The recorded run output was in
another run-log file in the same directory. The published
`oracle-synthetic-results.txt` is a byte-identical copy of that run log
(SHA-256 `750021e8a4446ec490917322ccc7af2520a6dc845de07c707d454708e7d42b03`).
The claim about a 5-unit receipt and a 2-unit delivery rests on that output,
not on the empty file.

`oracle-synthetic.py` (SHA-256
`3bd31738e45aae0331026e9df08124add2d2ff932d89ec5122f2b299d7185d73`) and
`direction-synthetic.py` (SHA-256
`3e469999dcef1c36331ad9b2f491e3a9ebcc46a5f54ef310b20964684bb15cf5`) are
synthetic-only scripts. They create their own product and roll back the
transaction. They read no legacy data and write no persistent rewrite value.

## Reproduction procedure

The single executable procedure is in
[`REPRODUCTION.md`](REPRODUCTION.md). It is not repeated here. It pins the
image by digest, creates a fresh isolated workspace before any side effect,
refuses existing files and symlinked or in-repo paths, waits for each new
PostgreSQL instance, writes all output inside that workspace, and removes only
a container whose full ID and run label match the current run. No external
runner interface is assumed. Do not remove the workspace automatically.

## Reproduction results in this worker

A fresh, uniquely named disposable PG17 container was used on 2026-11-28 to
re-run `oracle-synthetic.py`. It reported the same six lines as the recovered
output: receipt `done`, move `done`, one quant of `5.0`, delivery `done`, and
`3.0` after delivery. The server reported `PostgreSQL 17.12 (Debian
17.12-1.pgdg13+1)`. The container was removed after the run.

The direction capture and the UTM metadata capture were also re-run in fresh
containers with different unique names and ports. The direction output matched
the published file exactly, and the UTM capture produced an empty diff. Exact
commands and results are in [`REPRODUCTION.md`](REPRODUCTION.md). The other
eight metadata captures were published byte-identically but were not re-run.

## Limits

- A capture reproduces only for the recorded addon set, source commit, and
  server version. A different set can change extensions, indexes, and fields.
- `docs/DIFF.md` test-pass counts are reports from earlier workers. They were
  not run again in this documentation task. No parity claim is made from them.
- The synthetic oracle is a future comparison target. The rewrite implements
  no receiving, delivery, balance, reservation, valuation, or import behavior.
- The blocking decisions on analytic plans and editable tax configuration are
  recorded in [`docs/DECISIONS-PENDING.md`](../../../../docs/DECISIONS-PENDING.md).
  No decision was made or implied here.
