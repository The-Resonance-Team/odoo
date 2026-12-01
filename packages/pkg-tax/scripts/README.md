# Differential capture for pkg-tax

`capture.sh` builds a Docker image, starts a disposable PostgreSQL, installs Odoo 20 `account` in an empty database and runs `capture.py` in `odoo-bin shell`. The output is `tests/vectors/tracer.json`. It is not run in CI.

```
ODOO_OLD=<odoo-old checkout at the recorded commit> packages/pkg-tax/scripts/capture.sh
bun fmt
```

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
