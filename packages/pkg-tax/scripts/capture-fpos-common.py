# Shared prelude of the fiscal position capture scopes (see capture.sh, which prepends CAPTURE_META and pipes
# this file, then capture-fpos-<scope>.py, to the stdin of `odoo-bin shell`). `env` is provided by the shell.
#
# Self-contained: it does not use capture-common.py, so the existing scopes are not affected. Fiscal positions
# are records of `account.fiscal.position` (account/models/partner.py); every value a case records is READ
# BACK from Odoo after the records are created and flushed. Database ids are replaced by symbolic names
# (`tax_01`, `fp_01`, ...) numbered per case in creation order, so a recapture is byte-identical.
# Nothing is committed to the database: the transaction is rolled back.
import json
import random
import subprocess
import sys

from odoo.fields import Command

VERSION = 6

meta = CAPTURE_META  # noqa: F821  (injected by capture.sh)

commit = subprocess.run(
    ['git', '-c', 'safe.directory=/odoo', '-C', '/odoo', 'rev-parse', 'HEAD'],
    capture_output=True, text=True, check=True,
).stdout.strip()
if commit != meta['odooCommit']:
    sys.exit(f"refusing to capture: Odoo source is at {commit}, expected {meta['odooCommit']}")

modules = sorted(env['ir.module.module'].search([('state', '=', 'installed'), ('name', 'in', ['account'])]).mapped('name'))  # noqa: F821
if modules != ['account']:
    sys.exit(f'refusing to capture: account is not installed ({modules})')
if env['ir.module.module'].search([('state', '=', 'installed'), ('demo', '=', True)]):  # noqa: F821
    sys.exit('refusing to capture: demo data is loaded')

Fiscal = env['account.fiscal.position']  # noqa: F821
Tax = env['account.tax']  # noqa: F821
Account = env['account.account']  # noqa: F821
company = env.company  # noqa: F821

rng = random.Random(meta['seed'])


def symbols(prefix, records):
    """`{database id: prefix_NN}` numbered in the order of `records` (creation order)."""
    return {record.id: f'{prefix}_{n:02d}' for n, record in enumerate(records, start=1)}


def flush():
    """Write everything to the database and drop the cache, so the next read is what production reads."""
    env.flush_all()  # noqa: F821
    env.invalidate_all()  # noqa: F821


def write_fpos_doc(kind, scope, generator, call, cases):
    env.cr.rollback()  # noqa: F821  (nothing is persisted)
    doc = {
        'version': VERSION,
        'kind': kind,
        'scope': scope,
        'oracle': {
            'odoo': '20',
            'commit': meta['odooCommit'],
            'modules': modules,
            'demoData': False,
            'database': 'empty database, account installed, rolled back after capture',
            'dockerImageId': meta['imageId'],
            'imageInputsSha256': meta['imageInputsSha256'],
            'pythonBaseImageDigest': meta['pythonBaseDigest'],
            'postgresImage': meta['postgresImage'],
            'call': call,
        },
        'generator': {'name': generator, 'seed': meta['seed'], 'cases': meta['cases'], 'pythonRandom': 'random.Random(seed)'},
        'cases': cases,
    }
    sys.stdout.write(json.dumps(doc, indent=1, allow_nan=False, ensure_ascii=False) + '\n')
