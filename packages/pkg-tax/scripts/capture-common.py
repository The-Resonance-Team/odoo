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

from odoo.fields import Command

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


def spec(amount_type, amount, sequence=1, override=None, affected=True, include_base=False):
    return {'amountType': amount_type, 'amount': amount, 'sequence': sequence,
            'priceIncludeOverride': override, 'isBaseAffected': affected, 'includeBaseAmount': include_base}


def group(children, sequence=1, include_base=False):
    """A group of taxes; `children` are indices of earlier specs of the same case."""
    return {'amountType': 'group', 'sequence': sequence, 'children': children, 'includeBaseAmount': include_base}


INC, EXC = 'tax_included', 'tax_excluded'


PERCENTS = [0.0, 5.0, 6.0, 7.0, 10.0, 19.0, 20.0, 21.0, -5.0, -50.0, -100.0, 0.1, 0.2, 0.3, 7.7, 8.25, 12.5, 33.3333, 0.0001, 100.0, 150.0]
DIVISIONS = [5.0, 10.0, 12.5, 20.0, 25.0, 33.33, 33.34, 50.0, 100.0, 0.1, 0.2, 0.3]
FIXEDS = [0.0, 0.05, 0.1, 0.2, 0.3, 1.0, 1.005, 2.5, 2.675, 5.0, 10.0, 12.34, -3.0]


def gen_amount(amount_type):
    table = {'percent': PERCENTS, 'division': DIVISIONS, 'fixed': FIXEDS}[amount_type]
    if rng.random() < 0.75:
        return rng.choice(table)
    return round(rng.uniform(-10.0, 40.0), rng.choice([0, 1, 2, 4]))


def gen_price():
    kind = rng.choice(['cents', 'micro', 'half', 'sum', 'big', 'tiny', 'neg', 'zero', 'negzero'])
    if kind == 'cents':
        return rng.randint(0, 2_000_000) / 100.0
    if kind == 'micro':
        return rng.randint(0, 50_000_000) / 1_000_000.0
    if kind == 'half':  # exact decimal ties at the third digit, e.g. 1.005 (stored as a nearby double)
        return (rng.randint(0, 200_000) * 10 + 5) / 1000.0
    if kind == 'sum':
        return rng.randint(1, 99) / 10.0 + rng.randint(1, 99) / 10.0 * 0.1
    if kind == 'big':
        return float(rng.randint(10**8, 10**11)) + rng.randint(0, 99) / 100.0
    if kind == 'tiny':
        return rng.randint(1, 99) / 100_000.0
    if kind == 'neg':
        return -rng.randint(1, 1_000_000) / 100.0
    if kind == 'zero':
        return 0.0
    return -0.0


def gen_quantity():
    kind = rng.choice(['int', 'int', 'frac', 'third', 'one', 'neg', 'zero'])
    if kind == 'int':
        return float(rng.randint(1, 100))
    if kind == 'frac':
        return rng.randint(1, 4000) / 1000.0
    if kind == 'third':
        return rng.randint(1, 30) / 3.0
    if kind == 'one':
        return 1.0
    if kind == 'neg':
        return -float(rng.randint(1, 20))
    return 0.0


def create_taxes(name, specs, company_price_include):
    """Create one tax per spec and return the records. Database ids increase in creation order, so local
    id i + 1 is the (sequence, id) tie-break order of `_flatten_taxes_and_sort_them`. A group spec lists
    the indices of its children. `price_include` is a non-stored compute that does not depend on the
    company, so the company value is set BEFORE the taxes are created and read back from the records,
    never from an earlier case."""
    company.account_price_include = company_price_include
    created = []
    for i, spec in enumerate(specs):
        values = {
            'name': f'{name}-tax{i + 1}',
            'amount_type': spec['amountType'],
            'type_tax_use': 'sale',
            'sequence': spec['sequence'],
            'include_base_amount': spec['includeBaseAmount'],
        }
        if spec['amountType'] == 'group':
            values['children_tax_ids'] = [Command.set([created[j].id for j in spec['children']])]
        else:
            values.update({
                'amount': spec['amount'],
                'price_include_override': spec['priceIncludeOverride'] or False,
                'is_base_affected': spec['isBaseAffected'],
            })
        created.append(Tax.create(values))
    return created


def leaf_input(tax, local):
    # Read back what Odoo stored: `amount` is a Float(digits=(16, 4)) field and rounds on write.
    return {
        'id': local[tax.id],
        'sequence': tax.sequence,
        'amount': tax.amount,
        'amountType': tax.amount_type,
        'priceIncludeOverride': tax.price_include_override or None,
        'priceIncludeField': bool(tax.price_include),
        'includeBaseAmount': bool(tax.include_base_amount),
        'isBaseAffected': bool(tax.is_base_affected),
    }


def tax_input(tax, local):
    """The input entry of a tax passed to `compute_all`: a group carries its children in full."""
    entry = leaf_input(tax, local)
    if tax.amount_type == 'group':
        entry = {k: entry[k] for k in ('id', 'sequence', 'amount', 'amountType', 'includeBaseAmount', 'isBaseAffected')}
        entry['priceIncludeOverride'] = None
        entry['children'] = [leaf_input(child, local) for child in tax.children_tax_ids]
    return entry


def run_case(name, specs, price_unit, quantity, currency_name='USD', company_price_include='tax_excluded',
             document_tax_mode=None, special_mode=False, passed=None, extra_passed=()):
    """Create one tax per spec (database ids increase in creation order, so local id i + 1 is the
    (sequence, id) tie-break order of `_flatten_taxes_and_sort_them`), pass them to compute_all in a
    shuffled order and return the case document. A group spec lists the indices of its children. The
    taxes passed are the specs that are not a child of a group, plus `extra_passed` (indices passed a
    second time: a duplicate, or a child also passed on its own). `passed` fixes the list and skips the
    shuffle (`passed=[...]` in the order given)."""
    currency = CURRENCIES[currency_name]
    created = create_taxes(name, specs, company_price_include)
    local = {tax.id: i + 1 for i, tax in enumerate(created)}
    children = {j for spec in specs for j in spec.get('children', [])}
    if passed is None:
        passed = [i for i in range(len(created)) if i not in children] + list(extra_passed)
        order = list(range(len(passed)))
        rng.shuffle(order)
        passed = [passed[i] for i in order]

    inputs = [tax_input(created[i], local) for i in passed]
    # Pass the taxes in the order recorded in the input; duplicates stay in the recordset.
    taxes = Tax.browse([created[i].id for i in passed])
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
