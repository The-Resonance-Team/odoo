# Shared prelude of the formula capture scopes (see capture.sh, which prepends CAPTURE_META and pipes this file,
# then capture-formula-<scope>.py, to the stdin of `odoo-bin shell` on the database with `account_tax_python`).
# `env` is provided by the shell. Nothing is committed to the database: the transaction is rolled back.
#
# Unlike capture-common.py (module `account` only), this one needs `account_tax_python`; the old scopes and
# their vectors do not use it. Odoo's validation errors are translated messages: `error_of` maps each English
# message to the typed code of pkg-tax (docs/DIFF.md) and stops the capture when it meets one it does not know.
import json
import re
import subprocess
import sys

from odoo.exceptions import ValidationError

VERSION = 7
MODULES = ['account', 'account_tax_python']

meta = CAPTURE_META  # noqa: F821  (injected by capture.sh)

commit = subprocess.run(
    ['git', '-c', 'safe.directory=/odoo', '-C', '/odoo', 'rev-parse', 'HEAD'],
    capture_output=True, text=True, check=True,
).stdout.strip()
if commit != meta['odooCommit']:
    sys.exit(f"refusing to capture: Odoo source is at {commit}, expected {meta['odooCommit']}")

Tax = env['account.tax']  # noqa: F821
modules = sorted(env['ir.module.module'].search([('state', '=', 'installed'), ('name', 'in', MODULES)]).mapped('name'))  # noqa: F821
if modules != sorted(MODULES):
    sys.exit(f'refusing to capture: {MODULES} are not all installed ({modules})')
if env['ir.module.module'].search([('state', '=', 'installed'), ('demo', '=', True)]):  # noqa: F821
    sys.exit('refusing to capture: demo data is loaded')

# English prefix of the message -> (code, name of the parameter that is the rest of the message).
MESSAGES = [
    ('Invalid formula', 'invalid_formula', None),
    ('Invalid AST node: ', 'invalid_node', 'node'),
    ('Only int, float or None are allowed as constant values', 'constant_type', None),
    ('Unknown identifier: ', 'unknown_identifier', 'name'),
    ('Only read access to identifiers is allowed', 'write_access', None),
    ('Unknown function call', 'unknown_function', None),
    ('Kwargs are not allowed', 'kwargs_not_allowed', None),
    ("Only product['string'] or uom['string'] read-access is allowed", 'subscript_form', None),
]
FIELD_MESSAGE = re.compile(r"^Field '(.*)' is not accessible$", re.S)


def error_of(exc):
    """The typed error of a ValidationError of the formula helpers; any other exception stops the capture."""
    if not isinstance(exc, ValidationError):
        sys.exit(f'refusing to capture: unexpected exception {type(exc).__name__}: {exc}')
    message = exc.args[0]
    field = FIELD_MESSAGE.match(message)
    if field:
        return {'code': 'field_not_accessible', 'params': {'field': field.group(1)}}
    for prefix, code, param in MESSAGES:
        if message == prefix or (param and message.startswith(prefix)):
            return {'code': code, 'params': {param: message[len(prefix):]} if param else {}}
    sys.exit(f'refusing to capture: unmapped ValidationError message {message!r}')


def write_doc(scope, generator, cases, extra):
    env.cr.rollback()  # noqa: F821  (nothing is persisted)
    doc = {
        'version': extra.pop('version', VERSION),
        'scope': scope,
        'kind': extra.pop('kind', 'formula-check'),
        'oracle': {
            'odoo': '20',
            'commit': meta['odooCommit'],
            'modules': modules,
            'demoData': False,
            'database': 'empty database, account and account_tax_python installed, rolled back after capture',
            'dockerImageId': meta['imageId'],
            'imageInputsSha256': meta['imageInputsSha256'],
            'pythonBaseImageDigest': meta['pythonBaseDigest'],
            'postgresImage': meta['postgresImage'],
            'call': extra.pop('call'),
        },
        'generator': {'name': generator, 'seed': meta['seed'], 'cases': len(cases), 'rng': extra.pop('rng')},
        **extra,
        'cases': cases,
    }
    sys.stdout.write(json.dumps(doc, indent=1, sort_keys=True, allow_nan=False) + '\n')
