# Runs inside `odoo-bin shell` of the disposable Odoo 20 (see capture.sh, which prepends CAPTURE_META
# and pipes this file to stdin). `env` is provided by the shell. Writes one JSON document to stdout.
#
# Calls `account.tax.compute_all` (account/models/account_tax.py:4872-4989) on real tax records and
# records every number it returns. Nothing is committed to the database: the transaction is rolled back.
# Tracer scope only: percent taxes, price excluded, round_per_line, one currency.
import json
import random
import subprocess
import sys

GENERATOR = 'tracer-random-v1'
VERSION = 1

meta = CAPTURE_META  # noqa: F821  (injected by capture.sh)

commit = subprocess.run(
    ['git', '-c', 'safe.directory=/odoo', '-C', '/odoo', 'rev-parse', 'HEAD'],
    capture_output=True, text=True, check=True,
).stdout.strip()
if commit != meta['odooCommit']:
    sys.exit(f"refusing to capture: Odoo source is at {commit}, expected {meta['odooCommit']}")

Tax = env['account.tax']  # noqa: F821
company = env.company  # noqa: F821
currency = company.currency_id
company.tax_calculation_rounding_method = 'round_per_line'
ROUNDING_METHOD = 'round_per_line'

modules = sorted(env['ir.module.module'].search([('state', '=', 'installed'), ('name', 'in', ['account'])]).mapped('name'))  # noqa: F821
if modules != ['account']:
    sys.exit(f'refusing to capture: account is not installed ({modules})')
if env['ir.module.module'].search([('state', '=', 'installed'), ('demo', '=', True)]):  # noqa: F821
    sys.exit('refusing to capture: demo data is loaded')

rng = random.Random(meta['seed'])

AMOUNTS = [0.0, 5.0, 7.0, 10.0, 19.0, 20.0, 21.0, 100.0, 150.0, -5.0, 0.1, 7.7, 8.25, 12.5, 33.3333, 0.0001]


def gen_amount():
    if rng.random() < 0.7:
        return rng.choice(AMOUNTS)
    return round(rng.uniform(-30.0, 60.0), rng.choice([0, 1, 2, 4]))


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


cases = []
for n in range(meta['cases']):
    tax_count = rng.choice([0, 1, 1, 1, 2, 2, 3])
    price_unit = gen_price()
    quantity = gen_quantity()
    local = {}
    taxes = Tax
    inputs = []
    for i in range(tax_count):
        tax = Tax.create({
            'name': f'case{n}-tax{i + 1}',
            'amount_type': 'percent',
            'amount': gen_amount(),
            'type_tax_use': 'sale',
            'sequence': rng.choice([1, 1, 2, 3, 5, 10]),
            'price_include_override': 'tax_excluded',
            'include_base_amount': False,
        })
        # Read back what Odoo stored: `amount` is a Float(digits=(16, 4)) field and rounds on write.
        local[tax.id] = i + 1
        taxes |= tax
        inputs.append({'id': i + 1, 'sequence': tax.sequence, 'amount': tax.amount,
                       'amountType': tax.amount_type, 'priceInclude': False, 'includeBaseAmount': False})
    # Creation order gives increasing database ids, so the (sequence, id) tie-break order of
    # `_flatten_taxes_and_sort_them` matches the local ids 1..n.
    result = taxes.compute_all(price_unit, currency=currency, quantity=quantity)
    cases.append({
        'name': f'tracer-{n:03d}',
        'input': {
            'taxes': inputs,
            'baseLine': {'priceUnit': price_unit, 'quantity': quantity},
            'currency': {'name': currency.name, 'rounding': currency.rounding},
            'roundingMethod': ROUNDING_METHOD,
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
            } for t in result['taxes']],
        },
    })

env.cr.rollback()  # noqa: F821  (nothing is persisted)

doc = {
    'version': VERSION,
    'scope': 'tracer',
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
        'call': 'account.tax.compute_all(price_unit, currency=currency, quantity=quantity)',
    },
    'generator': {'name': GENERATOR, 'seed': meta['seed'], 'cases': meta['cases'], 'pythonRandom': 'random.Random(seed)'},
    'company': {'taxCalculationRoundingMethod': ROUNDING_METHOD},
    'cases': cases,
}
sys.stdout.write(json.dumps(doc, indent=1, allow_nan=False) + '\n')
