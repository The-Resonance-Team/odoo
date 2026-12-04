# Scope `cash-rounding`: `_get_tax_totals_summary` with an `account.cash.rounding` (both strategies, methods
# UP, DOWN and HALF-UP, rounding in {0.05, 0.1, 1, 0.5, 0.01, 0.25, 5}) and with `special_type = 'cash_rounding'`
# lines, on documents like the `tax-totals` scope (taxes, tax groups, currencies, rate rows).
# Used after capture-common.py, capture-document-common.py, capture-document-generators.py and
# capture-totals-common.py.
GENERATOR = 'cash-rounding-random-v1'

CASH_ROUNDINGS = [0.05, 0.05, 0.1, 1.0, 0.5, 0.01, 0.25, 5.0]
G = lambda name, sequence=1, preceding=None, label=None: {'name': name, 'sequence': sequence, 'precedingSubtotal': preceding, 'posReceiptLabel': label}  # noqa: E731


def cash(rounding, strategy, method='HALF-UP'):
    return {'rounding': rounding, 'strategy': strategy, 'roundingMethod': method}


def gen_cash():
    return cash(rng.choice(CASH_ROUNDINGS), rng.choice(['add_invoice_line', 'biggest_tax']),
                rng.choice(['HALF-UP', 'HALF-UP', 'UP', 'DOWN']))


# (specs, group specs, group of each spec, lines, cash rounding, document rounding, company kind, document rate, kwargs):
# the division-tax case of test_cash_rounding (rate 0.5 against the company currency) and edge shapes.
DIVISIONS_5 = [spec('division', a) for a in (5.0, 3.0, 0.65, 9.0, 15.0)]
PINNED = [
    (DIVISIONS_5, [G('a')], [0] * 5, [L(32.4)], cash(0.05, 'add_invoice_line'), 0.01, 0.01, 0.5, {'rounding_method': 'round_per_line'}),
    (DIVISIONS_5, [G('a')], [0] * 5, [L(32.4)], cash(0.05, 'biggest_tax'), 0.01, 0.01, 0.5, {'rounding_method': 'round_per_line'}),
    ([P(21.0)], [G('a')], [0], [L(10.03)], cash(0.05, 'add_invoice_line', 'UP'), 0.01, 'same', None, {}),
    ([P(21.0)], [G('a')], [0], [L(10.03)], cash(0.05, 'biggest_tax', 'DOWN'), 0.01, 'same', None, {}),
    ([P(21.0)], [G('a')], [0], [L(10.0, passed=[])], cash(0.05, 'biggest_tax'), 0.01, 'same', None, {}),
    ([P(10.0), P(20.0)], [G('a'), G('b')], [0, 1], [L(33.33), L(12.5, 7.0)], cash(1.0, 'biggest_tax'), 0.01, 'same', None, {}),
    ([P(10.0)], [G('a')], [0], [L(33.33), {**L(0.02, passed=[]), 'specialType': 'cash_rounding'}], cash(0.05, 'add_invoice_line'), 0.01, 'same', None, {}),
]

cases = []
for n, (specs, group_specs, group_of, lines, cash_rounding, document_rounding, company_kind, document_rate, kwargs) in enumerate(PINNED):
    lines = fill_passed(specs, [dict(line) for line in lines])
    document, company_currency = setup_currencies(document_rounding, company_kind, document_rate, None)
    kwargs = {'rounding_method': 'round_globally', **kwargs}
    cases.append(run_totals(f'cash-rounding-{n:03d}', specs, group_specs, group_of, lines, document, company_currency,
                            cash_rounding=cash_rounding, **kwargs))

for n in range(len(PINNED), meta['cases']):
    specs = gen_specs()
    group_specs = gen_group_specs()
    group_of = gen_group_of(specs, group_specs)
    lines = gen_lines(specs, rng.choice([1, 1, 2, 3, 4, 6]), False)
    cash_rounding = gen_cash()
    # About one case in five has a `cash_rounding` line, which wins over the cash rounding argument.
    if rng.random() < 0.2:
        price = rng.choice([0.01, -0.01, 0.02, -0.02, 0.03, 0.4, -0.4, 1.0])
        lines.append({**L(price, 1.0, passed=[]), 'specialType': 'cash_rounding'})
    document, company_currency = gen_currencies()
    kwargs = gen_totals_kwargs()
    cases.append(run_totals(f'cash-rounding-{n:03d}', specs, group_specs, group_of, lines, document, company_currency,
                            cash_rounding=cash_rounding, **kwargs))

write_document_doc('cash-rounding', GENERATOR, cases, TOTALS_CALL)
