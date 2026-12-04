# Scope `repartition`: taxes with several repartition lines per document type (splits that need the rounding
# delta, a zero line, accounts, tags and sequences), invoice and refund, in USD, JPY and KWD.
# Used after capture-common.py and capture-accounting-common.py.
GENERATOR = 'repartition-random-v1'

P = lambda amount, reps, sequence=1, override=None, base=False: {  # noqa: E731
    **spec('percent', amount, sequence, override, True, base), 'reps': reps}


def both(lines):
    return {'invoice': lines, 'refund': lines}


def split(*percents, account='acc_tax_payable'):
    return both([rep_line('base', 100.0)] + [rep_line('tax', p, account) for p in percents])


# (specs, price_unit, quantity, kwargs). 0.1 at 10% is a tax of 0.01: two halves of 0.005 round up to 0.01 each.
PINNED = [
    ([P(10.0, split(100.0))], 100.0, 1.0, {}),
    ([P(10.0, split(40.0, 60.0))], 100.0, 1.0, {}),
    ([P(10.0, split(33.33, 66.67))], 0.15, 1.0, {}),
    ([P(10.0, split(50.0, 50.0))], 0.1, 1.0, {}),
    ([P(10.0, split(50.0, 50.0))], 0.1, 1.0, {'rounding_method': 'round_globally'}),
    ([P(10.0, split(25.0, 25.0, 50.0))], 1.05, 3.0, {'is_refund': True}),
    ([P(10.0, split(0.0, 100.0))], 123.45, 1.0, {}),
    ([P(19.0, split(99.99, 0.01))], 12345.67, 1.0, {}),
    ([P(7.0, split(33.33, 66.67))], 1234.0, 3.0, {'currency_name': 'JPY'}),
    ([P(15.0, split(12.5, 87.5))], 12.345, 2.0, {'currency_name': 'KWD'}),
]

cases = []
for n, (specs, price_unit, quantity, kwargs) in enumerate(PINNED):
    cases.append(run_accounting_case(f'repartition-{n:03d}', specs, price_unit, quantity, **kwargs))
for n in range(len(PINNED), meta['cases']):
    cases.append(gen_accounting_case(n, 'repartition', max_taxes=3, p_split=0.8, p_reverse=0.0, p_include_base=0.2,
                                     p_group=0.05, tag_rate=0.5, account_rate=0.7))
write_accounting_doc('repartition', GENERATOR, cases)
