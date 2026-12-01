# Scope `multi-currency`: documents whose currency differs from the company currency. Each case creates
# its own currencies (rounding in {1, 0.1, 0.01, 0.05, 0.001, 0.0001}) and `res.currency.rate` rows, sets the
# company currency, and records the effective rate Odoo computes for the document currency
# (`res.currency._compute_current_rate`: the document currency's rate over the company currency's rate)
# as the `rate` of every base line. Taxes, lines, rounding methods and modes are generated as in the
# `round-globally` scope; there is no `compute_all` view (it has no rate).
# Used after capture-common.py, capture-document-common.py and capture-document-generators.py, which has the
# currency helpers (`setup_currencies`).
GENERATOR = 'multi-currency-random-v1'
CALL = ('account.tax._add_tax_details_in_base_lines + _round_base_lines_tax_details with the company rounding method; '
        'rate = res.currency.rate of the document currency read after the company currency is set')

def run_multi(name, specs, lines, document_rounding, company_kind, document_rate, company_rate, **kwargs):
    document, company_currency = setup_currencies(document_rounding, company_kind, document_rate, company_rate)
    return run_document(name, specs, lines, currency_name=document.name, company_currency_name=company_currency.name,
                        read_rate=True, **kwargs)


# (specs, lines, document rounding, company kind, document rate, company rate): hand-picked rounding/rate pairs.
PINNED = [
    ([P(21.0)], [L(10.04, 1.0, 10)] + [L(1.04, 1.0, 10)] * 10, 0.01, 0.01, 1.17, 1.0),
    ([P(19.99)], [L(19.99), L(19.99), L(-39.98)], 0.05, 0.01, 3.0, 1.0),
    ([P(10.0, 1, INC), P(10.0, 2, INC)], [L(100.0), L(100.0), L(100.0)], 1.0, 0.01, 145.2, 1.0),
    ([P(21.0, 1, INC)], [L(0.1 + 0.2), L(1.005), L(2.675)], 0.0001, 'JPY', 0.0067, None),
    ([P(21.0)], [L(33.33, 3.0), L(12.5, 7.0, 3.0)], 0.001, 'KWD', 1 / 3, None),
    ([P(21.0)], [L(10.0), L(10.0), L(10.0)], 0.1, 'same', 2.0, None),
]

cases = []
for n, (specs, lines, document_rounding, company_kind, document_rate, company_rate) in enumerate(PINNED):
    lines = fill_passed(specs, [dict(line) for line in lines])
    cases.append(run_multi(f'multi-currency-{n:03d}', specs, lines, document_rounding, company_kind, document_rate,
                           company_rate))

for n in range(len(PINNED), meta['cases']):
    specs = gen_specs()
    lines = gen_lines(specs, rng.choice([1, 2, 2, 3, 4, 5, 6, 8]), False)
    document_rounding = ROUNDINGS[n % len(ROUNDINGS)]
    company_kind = rng.choice(['same', *BUILTIN, *BUILTIN, rng.choice(ROUNDINGS), rng.choice(ROUNDINGS),
                               rng.choice(ROUNDINGS)])
    document_rate = gen_rate() if rng.random() < 0.9 else None
    company_rate = gen_rate() if rng.random() < 0.7 else None
    kwargs = {
        'rounding_method': rng.choice(['round_globally', 'round_globally', 'round_globally', 'round_per_line']),
        'company_price_include': rng.choice([INC, EXC]),
        'document_tax_mode': rng.choice([None, None, INC, EXC]),
        'special_mode': rng.choice([False, False, False, 'total_excluded', 'total_included']),
    }
    cases.append(run_multi(f'multi-currency-{n:03d}', specs, lines, document_rounding, company_kind, document_rate,
                           company_rate, **kwargs))

write_document_doc('multi-currency', GENERATOR, cases, CALL)
