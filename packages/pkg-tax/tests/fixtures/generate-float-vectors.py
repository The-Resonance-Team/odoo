#!/usr/bin/env python3
"""Regenerate float-vectors.json from Odoo 20's own float_round.

Usage: python3 generate-float-vectors.py <odoo-old checkout> > float-vectors.json

The per-line percent, price-excluded computation below copies the operation
order of account/models/account_tax.py (`_get_tax_details` :1142-1340,
`_eval_tax_amount_price_excluded` :1122, `compute_all` :4872-4989).
`float_round` is loaded from odoo/tools/float_utils.py unchanged.
"""
import importlib.util
import json
import sys

spec = importlib.util.spec_from_file_location('float_utils', f'{sys.argv[1]}/odoo/tools/float_utils.py')
fu = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fu)
float_round = fu.float_round


def compute_all(price_unit, quantity, taxes, rounding, excluded=()):
    # taxes: list of (id, sequence, amount); sorted like `_flatten_taxes_and_sort_them`.
    sorted_taxes = [t for t in sorted(taxes, key=lambda t: (t[1], t[0])) if t[0] not in excluded]
    raw_base = quantity * price_unit
    raw_base = float_round(raw_base, precision_rounding=rounding)
    data = []
    for tax_id, _sequence, amount in sorted_taxes:
        extra_base_for_tax = 0.0
        tax_amount = (raw_base + extra_base_for_tax) * amount / 100.0
        tax_amount = float_round(tax_amount, precision_rounding=rounding)
        data.append((tax_id, tax_amount))
    if data:
        extra_base_for_base = 0.0
        base = raw_base + extra_base_for_base
        total_excluded = base
        total_included = total_excluded + sum(a for _, a in data)
        # compute_all adds a 0.0 delta to each tax amount (account_tax.py:2490-2510): -0.0 becomes 0.0.
        taxes_data = [{'taxId': i, 'baseAmount': base, 'taxAmount': a + 0.0} for i, a in data]
    else:
        total_included = total_excluded = raw_base
        taxes_data = []
    return {
        'totalExcluded': float_round(total_excluded, precision_rounding=rounding),
        'totalIncluded': float_round(total_included, precision_rounding=rounding),
        'taxesData': taxes_data,
    }


T10 = [(1, 1, 10.0)]
CASES = [
    ('sum 0.1 + 0.2 as price', 0.1 + 0.2, 1, T10, 0.01),
    ('0.1 * 3 as price times quantity', 0.1, 3, T10, 0.01),
    ('1.005 rounds half up despite binary below', 1.005, 1, T10, 0.01),
    ('2.675 rounds half up despite binary below', 2.675, 1, T10, 0.01),
    ('1.005 tax 15 percent', 1.005, 1, [(1, 1, 15.0)], 0.01),
    ('negative 2.675', -2.675, 1, T10, 0.01),
    ('negative 1.005', -1.005, 1, T10, 0.01),
    ('price times quantity 1.005 * 3', 1.005, 3, [(1, 1, 7.0)], 0.01),
    ('tax amount at exact half 0.05', 0.5, 1, [(1, 1, 10.0)], 0.01),
    ('tax amount just below half 0.045', 0.45, 1, [(1, 1, 10.0)], 0.01),
    ('tax amount 0.015 from 0.15 at 10 percent', 0.15, 1, T10, 0.01),
    ('tax amount 0.285 from 2.85 at 10 percent', 2.85, 1, T10, 0.01),
    ('large amount 1e15 + 0.3', 1e15 + 0.3, 1, T10, 0.01),
    ('large amount 123456789012345.67', 123456789012345.67, 1, [(1, 1, 8.0)], 0.01),
    ('large amount 9007199254740.99 times 3', 9007199254740.99, 3, [(1, 1, 21.0)], 0.01),
    ('huge amount 1e16', 1e16, 1, T10, 0.01),
    ('negative large amount', -123456789012345.67, 1, [(1, 1, 8.0)], 0.01),
    ('negative zero price', -0.0, 1, T10, 0.01),
    ('negative zero price without tax', -0.0, 1, [], 0.01),
    ('positive zero price', 0.0, 1, T10, 0.01),
    ('zero quantity', 100.0, 0, T10, 0.01),
    ('negative quantity', 100.0, -2, T10, 0.01),
    ('negative zero quantity', 100.0, -0.0, T10, 0.01),
    ('tiny negative base rounds to zero', -0.004, 1, T10, 0.01),
    ('tiny positive base rounds to zero', 0.004, 1, T10, 0.01),
    ('tiny negative base without tax', -0.004, 1, [], 0.01),
    ('base 0.005 rounds up', 0.005, 1, T10, 0.01),
    ('base -0.005 rounds away from zero', -0.005, 1, T10, 0.01),
    ('zero percent tax', 100.0, 1, [(1, 1, 0.0)], 0.01),
    ('negative percent tax', 100.0, 1, [(1, 1, -5.0)], 0.01),
    ('negative zero percent tax', 100.0, 1, [(1, 1, -0.0)], 0.01),
    ('negative price negative zero tax', -100.0, 1, [(1, 1, 0.0)], 0.01),
    ('no taxes', 33.335, 1, [], 0.01),
    ('two taxes 10 and 20 percent', 100.0, 1, [(1, 1, 10.0), (2, 2, 20.0)], 0.01),
    ('two taxes listed out of sequence', 100.0, 1, [(2, 5, 20.0), (1, 9, 10.0)], 0.01),
    ('two taxes same sequence ordered by id', 100.0, 1, [(7, 1, 20.0), (3, 1, 10.0)], 0.01),
    ('three taxes with fractions', 33.33, 3, [(1, 1, 5.5), (2, 2, 0.1), (3, 3, 12.3)], 0.01),
    ('rounding 0.05 step', 4.75, 1, [(1, 1, 5.0)], 0.05),
    ('rounding 0.05 step from 47.6', 47.6, 2, [(1, 1, 5.0)], 0.05),
    ('rounding 1 step', 2.5, 1, [(1, 1, 10.0)], 1.0),
    ('rounding 1 step negative half', -2.5, 1, [(1, 1, 10.0)], 1.0),
    ('rounding 0.001 step', 1.0005, 1, T10, 0.001),
    ('rounding 0.001 step 2.0015', 2.0015, 3, [(1, 1, 3.3)], 0.001),
    ('rounding 100 step', 1250.0, 1, T10, 100.0),
    ('0.07 * 100 style product', 0.07, 100, [(1, 1, 8.0)], 0.01),
    ('1.15 * 100 style product', 1.15, 100, [(1, 1, 8.0)], 0.01),
    ('4.35 * 100 style product', 4.35, 100, [(1, 1, 8.0)], 0.01),
    ('price 19.99 quantity 3 tax 19 percent', 19.99, 3, [(1, 1, 19.0)], 0.01),
    ('excluded tax filtered out', 100.0, 1, [(1, 1, 10.0), (2, 2, 20.0)], 0.01, (2,)),
]

out = []
for name, price_unit, quantity, taxes, rounding, *rest in CASES:
    excluded = rest[0] if rest else ()
    out.append({
        'name': name,
        'priceUnit': price_unit,
        'quantity': quantity,
        'taxes': [{'id': i, 'sequence': s, 'amount': a} for i, s, a in taxes],
        'precisionRounding': rounding,
        'excludedTaxIds': list(excluded),
        'expected': compute_all(price_unit, quantity, taxes, rounding, excluded),
    })
print(json.dumps(out, indent=2))
