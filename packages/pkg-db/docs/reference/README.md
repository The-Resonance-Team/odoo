# Safe PostgreSQL 17 Odoo reference profile

This is a repeatable way to create a **new** isolated Odoo 20 reference on
PostgreSQL 17. It supports comparison of the old Odoo database with the
rewrite. It is not the rewrite target database, which stays on PostgreSQL 19.

The tool is one file: [`reference_pg17.py`](../../reference/reference_pg17.py).
Its tests are [`test_reference_pg17.py`](../../reference/test_reference_pg17.py).
Only structural metadata is written. No data dump, business row, password, or
database secret is captured in the repo.

## Interface

Every target is an explicit input. The tool never guesses a source, an
environment, a name, a port, or a directory.

| Input                      | Meaning                                                         |
| -------------------------- | --------------------------------------------------------------- |
| `--source`                 | Absolute Odoo 20 source path. Used read-only.                   |
| `--python`                 | Absolute path to a compatible virtual-environment `python`.     |
| `--profile`                | `base`, `stock`, or `core`. Selects the requested addon set.    |
| `--container`              | New, unique Docker container name.                              |
| `--database`               | New, unique PostgreSQL database name.                           |
| `--port`                   | Free local TCP port. Never a port of an existing server.        |
| `--data-dir`               | New absolute directory outside the repo, source, and worktrees. |
| `--env-file` (`check-env`) | Optional 0600 file written by a run, to bind the URL to it.     |

`base` adds no extra addon. `stock` adds the `stock` addon. `core` adds
`account`, `sale`, `stock`, and `sale_management`. Odoo installs its own
dependencies, so the installed set is larger than the requested set. The
controller requires Python 3.11 or newer; `--python` selects the separate
virtual environment used to run Odoo.

### Commands

Replace each `<...>` with a caller-supplied value. This document contains no
machine path and no URL.

```sh
TOOL=packages/pkg-db/reference/reference_pg17.py
DATA_DIR='<new-absolute-data-dir>'

PYTHONDONTWRITEBYTECODE=1 python3 "$TOOL" up \
  --source <absolute-odoo-source> \
  --python <absolute-venv-python> \
  --profile stock \
  --container odoo-ref-pg17-<unique> \
  --database odoo_ref_pg17_<unique> \
  --port <free-local-port> \
  --data-dir "$DATA_DIR"

# Export the private URL without printing it.
set -a
. "$DATA_DIR/reference.env"
set +a

PYTHONDONTWRITEBYTECODE=1 python3 "$TOOL" check-env \
  --env-file "$DATA_DIR/reference.env"

PYTHONDONTWRITEBYTECODE=1 python3 "$TOOL" down \
  --container odoo-ref-pg17-<unique> \
  --data-dir "$DATA_DIR"

python3 -B -m unittest discover -s packages/pkg-db/reference -p 'test_*.py'
```

`up` prints the run id, profile, names, addon and table counts, and the
metadata path. It never prints the database URL or a password.

## Safety contract

1. PostgreSQL runs in a pinned `postgres:17` Docker container with its data
   directory on tmpfs, not an anonymous Docker volume. No native database
   install is used. Only `127.0.0.1:<port>` is published.
2. The persistent rewrite server at `127.0.0.1:55432` is never contacted,
   rebuilt, or changed. Ports 5432, 55432, and 55439 are refused. A URL whose
   query or fragment could override connection parameters is refused.
3. An existing container name, an existing database name, a bound port, or an
   existing data directory makes the command fail closed. No reuse and no
   `--force`. The tool checks the original absolute data-directory path for
   symlink components before resolving it, and refuses a symlink path even
   when its target lies outside protected roots. It refuses a directory inside
   the repository, the Odoo source, or any worktree found by
   `git worktree list`, and a directory that contains one of those roots. A
   failed or empty `git worktree list` makes the run fail closed.
4. The source must have a clean `git status --porcelain`, so tracked and
   untracked non-ignored files are checked. **Ignored addon files are not
   covered by this check** and are not claimed as verified. The commit is
   captured before preflight; the end of the run requires the exact same
   commit and the same clean state. `odoo.release.version` must report Odoo 20. This checks the checkout during the run; it is not a proof about files
   outside that window.
5. Odoo runs with `PYTHONDONTWRITEBYTECODE=1` and a separate data directory.
   The source is not written by this tool. Every child process gets an
   allowlisted environment; unrelated user tokens are dropped.
6. The Python path must be an executable inside a virtual environment with
   `psycopg2` and Python 3.10 or newer.
7. The database is created without demo data and without a country. Odoo
   initialization runs with no HTTP server and a private config file.
   Installation is refused if a requested addon is not `installed`, if an
   addon is failed or pending, or if demo data is present. The Odoo admin
   account keeps Odoo's built-in default password for this disposable local
   reference; the tool generates no admin secret and puts no generated secret
   in a process argument.
8. A per-run unpredictable id labels the container. The database password is
   passed to Docker through a 0600 env file, not a process argument; Odoo reads
   it from a 0600 config file. A 0600 marker in the data directory records the
   exact created container id, name, database, port, run id, source commit, and
   version. The data directory and container are bound by that record.
9. `down` removes a container only when its label and inspected id both match
   the marker. A mismatch, an empty id, or a foreign container makes it refuse.
   `down` never deletes the data directory. On `up` failure, only the verified
   owned container is removed; the data directory is reported and retained for
   review.
10. `ODOO_REFERENCE_DATABASE_URL` is written only to the 0600 file
    `reference.env`. `check-env` checks that the value has one explicit local
    shape; it does **not** prove that the server is owned. With `--env-file`,
    it also requires the value to match the private file from a run. No URL or
    credential appears in this document, the repo, or the tool output.

## Provenance recorded in metadata

`metadata.json` records: the source commit captured before preflight, a
`source_porcelain_clean` flag, an explicit `source_ignored_files_covered: false`
flag, the reported Odoo version, the Python version, the PostgreSQL server
version, the pinned image digest, the profile, requested addons, no-demo
status, the installed addon names and versions, structural counts, and the run
ids. The source path is a caller input and is not copied into this document.

## Proof results

A proof run used one newly created, uniquely named disposable container and a
new data directory. It recorded safe provenance and structural counts, and the
source checkout was clean before and after. Negative runs refused the exact
query-override URL from review, encoded and fragment URL tricks, an existing
container, the persistent port, an in-repository data directory, a mismatched
container id, and an unbound URL. `check-env` matched the private binding file
without printing a value. `down` removed only the owned container and retained
the data directory. The persistent server and all pre-existing containers
stayed running. The later symlink and worktree regression checks used mocks
only; no container or database was created or inspected for those checks.

## Limits

- The URL guard checks shape only. Even a matching binding file proves only
  that the value equals what this tool wrote; it is not a general ownership or
  reachability proof.
- The clean-source check does not see git-ignored files, so ignored addon code
  is outside the verified provenance.
- `down` does not remove the data directory. A caller must review and remove it
  separately. This avoids recursive deletion of user-modified data. The
  disposable PostgreSQL data is lost when its container stops.
- The Odoo admin account uses a well-known default password in this throwaway
  local database. The tool does not claim a generated admin credential.
- This is structural metadata, not a behavioral oracle. It does not prove
  business parity, import support, access rules, accounting, or addon behavior.
- The profiles do not cover all 632 production addon candidates. The source
  scan found 670 manifests: 632 production candidates and 36 test-only addons.
  An addon outside the chosen profile is not absent from the rewrite or outside
  project scope.
- No country localization, customer addon, custom field, or customer data was
  installed or observed. Odoo can add fields at runtime; the rewrite uses a
  static build-time schema. That difference is recorded in `docs/DIFF.md`.
- Counts apply only to the `public` schema of the captured profile and to the
  recorded commit. Image or addon changes can change them.
- The rewrite target is PostgreSQL 19. A catalog representation difference is
  possible; it is not a schema relaxation. See the existing PostgreSQL 17 and
  19 comparison in `../odoo-product-reference-pg17.md`.
- No full dump, data-only dump, password hash, database secret, or synthetic
  business row is part of this reference.
