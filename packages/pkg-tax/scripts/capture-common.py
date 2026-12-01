# Shared prelude of the capture scopes after the tracer (see capture.sh, which prepends CAPTURE_META and
# pipes this file, then capture-<scope>.py, to the stdin of `odoo-bin shell`). `env` is provided by the shell.
#
# Calls `account.tax.compute_all` (account/models/account_tax.py:4872-4989) on real tax records and records
# every number it returns. Nothing is committed to the database: the transaction is rolled back.
# `capture.py` (the tracer scope) is self-contained and does not use this file.
import json
import random
import subprocess
import sys

VERSION = 2
ROUNDING_METHOD = 'round_per_line'

meta = CAPTURE_META  # noqa: F821  (injected by capture.sh)

commit = subprocess.run(
    ['git', '-c', 'safe.directory=/odoo', '-C', '/odoo', 'rev-parse', 'HEAD'],
    capture_output=True, text=True, check=True,
).stdout.strip()
if commit != meta['odooCommit']:
    sys.exit(f"refusing to capture: Odoo source is at {commit}, expected {meta['odooCommit']}")

Tax = env['account.tax']  # noqa: F821
company = env.company  # noqa: F821
company.tax_calculation_rounding_method = ROUNDING_METHOD

modules = sorted(env['ir.module.module'].search([('state', '=', 'installed'), ('name', 'in', ['account'])]).mapped('name'))  # noqa: F821
if modules != ['account']:
    sys.exit(f'refusing to capture: account is not installed ({modules})')
if env['ir.module.module'].search([('state', '=', 'installed'), ('demo', '=', True)]):  # noqa: F821
    sys.exit('refusing to capture: demo data is loaded')

rng = random.Random(meta['seed'])


def find_currency(name, rounding):
    currency = env['res.currency'].with_context(active_test=False).search([('name', '=', name)])  # noqa: F821
    if len(currency) != 1 or currency.rounding != rounding:
        sys.exit(f'refusing to capture: currency {name} is not as expected (rounding {currency.rounding})')
    return currency


CURRENCIES = {
    'USD': find_currency('USD', 0.01),
    'JPY': find_currency('JPY', 1.0),
    'KWD': find_currency('KWD', 0.001),
}


def run_case(name, specs, price_unit, quantity, currency_name='USD', company_price_include='tax_excluded',
             document_tax_mode=None, special_mode=False):
    """Create one tax per spec (database ids increase in creation order, so local id i + 1 is the
    (sequence, id) tie-break order of `_flatten_taxes_and_sort_them`), pass them to compute_all in a
    shuffled order and return the case document."""
    currency = CURRENCIES[currency_name]
    # `price_include` is a non-stored compute that does not depend on the company, so the company value is
    # set BEFORE the taxes are created and read back from the records, never from an earlier case.
    company.account_price_include = company_price_include
    created = []
    for i, spec in enumerate(specs):
        tax = Tax.create({
            'name': f'{name}-tax{i + 1}',
            'amount_type': spec['amountType'],
            'amount': spec['amount'],
            'type_tax_use': 'sale',
            'sequence': spec['sequence'],
            'price_include_override': spec['priceIncludeOverride'] or False,
            'include_base_amount': False,
            'is_base_affected': spec['isBaseAffected'],
        })
        created.append(tax)
    local = {tax.id: i + 1 for i, tax in enumerate(created)}
    order = list(range(len(created)))
    rng.shuffle(order)
    inputs = []
    for i in order:
        tax = created[i]
        # Read back what Odoo stored: `amount` is a Float(digits=(16, 4)) field and rounds on write.
        inputs.append({
            'id': local[tax.id],
            'sequence': tax.sequence,
            'amount': tax.amount,
            'amountType': tax.amount_type,
            'priceIncludeOverride': tax.price_include_override or None,
            'priceIncludeField': bool(tax.price_include),
            'includeBaseAmount': bool(tax.include_base_amount),
            'isBaseAffected': bool(tax.is_base_affected),
        })
    # Pass the taxes in the shuffled order.
    taxes = Tax.browse([created[i].id for i in order])
    ctx = {}
    if special_mode == 'total_included':
        ctx['force_price_include'] = True
    elif special_mode == 'total_excluded':
        ctx['force_price_include'] = False
    result = taxes.with_context(**ctx).compute_all(
        price_unit, currency=currency, quantity=quantity, document_tax_mode=document_tax_mode)
    return {
        'name': name,
        'input': {
            'taxes': inputs,
            'baseLine': {'priceUnit': price_unit, 'quantity': quantity},
            'currency': {'name': currency.name, 'rounding': currency.rounding},
            'roundingMethod': ROUNDING_METHOD,
            'companyPriceInclude': company_price_include,
            'documentTaxMode': document_tax_mode,
            'specialMode': special_mode,
        },
        'output': {
            'totalExcluded': result['total_excluded'],
            'totalIncluded': result['total_included'],
            'totalVoid': result['total_void'],
            'taxes': [{
                'id': local[t['id']],
                'sequence': t['sequence'],
                'amount': t['amount'],
                'base': t['base'],
                'priceInclude': t['price_include'],
                'group': local.get(t['group'].id, 0) if t['group'] else 0,
            } for t in result['taxes']],
        },
    }


def write_doc(scope, generator, cases):
    env.cr.rollback()  # noqa: F821  (nothing is persisted)
    doc = {
        'version': VERSION,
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
            'call': 'account.tax.compute_all(price_unit, currency=currency, quantity=quantity, document_tax_mode=document_tax_mode), '
                    'with_context(force_price_include=...) for the special modes',
        },
        'generator': {'name': generator, 'seed': meta['seed'], 'cases': meta['cases'], 'pythonRandom': 'random.Random(seed)'},
        'company': {'taxCalculationRoundingMethod': ROUNDING_METHOD},
        'cases': cases,
    }
    sys.stdout.write(json.dumps(doc, indent=1, allow_nan=False) + '\n')
