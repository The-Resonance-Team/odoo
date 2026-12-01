# Scope `price-included`: percent, division and fixed taxes in a flat list, price included or excluded
# through the tax override, the company default, `document_tax_mode` or the special modes
# (`force_price_include`). No groups, no `include_base_amount`. Used after capture-common.py, which
# defines `spec`, `INC`, `EXC` and the amount, price and quantity generators.
GENERATOR = 'price-included-random-v1'


# Pinned cases first, so each bucket of floating-point trouble is present whatever the seed gives.
# (name, specs, price_unit, quantity, kwargs)
PINNED = [
    ('p1005', [spec('percent', 10.0, override=INC)], 1.005, 1.0, {}),
    ('p2675', [spec('percent', 10.0, override=INC)], 2.675, 1.0, {}),
    ('sum01-02', [spec('percent', 10.1, override=INC), spec('percent', 20.2, override=INC)], 0.1 + 0.2, 1.0, {}),
    ('sum01-02-03', [spec('percent', 0.1, override=INC), spec('percent', 0.2, 1, INC), spec('percent', 0.3, 1, INC)], 100.0, 3.0, {}),
    ('negzero-price', [spec('fixed', 1.0), spec('percent', 21.0, 2, INC)], -0.0, 1.0, {}),
    ('negzero-fixed', [spec('fixed', 5.0, override=INC)], -0.0, 2.0, {}),
    ('zero-qty', [spec('percent', 21.0, override=INC), spec('fixed', 1.0, 2, INC)], 10.0, 0.0, {}),
    ('negzero-qty', [spec('percent', 21.0, override=INC)], 10.0, -0.0, {}),
    ('division100-incl', [spec('division', 100.0, override=INC)], 100.0, 1.0, {}),
    ('division100-excl', [spec('division', 100.0, override=EXC)], 100.0, 1.0, {}),
    ('division-sum100-excl', [spec('division', 33.33, 1, EXC), spec('division', 33.33, 1, EXC), spec('division', 33.34, 1, EXC)], 100.0, 1.0, {}),
    ('division-sum100-incl', [spec('division', 33.33, 1, INC), spec('division', 33.33, 1, INC), spec('division', 33.34, 1, INC)], 100.0, 1.0, {}),
    ('percent-sum-minus100', [spec('percent', -50.0, override=INC), spec('percent', -50.0, override=INC)], 100.0, 1.0, {}),
    ('percent-minus100', [spec('percent', -100.0, override=INC)], 100.0, 1.0, {}),
    ('big-1e11', [spec('percent', 21.0, override=INC)], 1e11 + 0.37, 3.0, {}),
    ('big-1e8-fixed', [spec('percent', 19.0, override=INC), spec('fixed', 2.5, 2, INC)], 123456789.12, 7.0, {}),
    ('negative-price', [spec('fixed', 3.0, override=INC), spec('percent', 7.0, 2, INC)], -123.45, 2.0, {}),
    ('negative-qty-fixed', [spec('fixed', 3.0), spec('percent', 10.0, 2)], 50.0, -3.0, {}),
    ('third-qty', [spec('percent', 21.0, override=INC)], 10.0, 10 / 3.0, {}),
    ('seq-tie', [spec('percent', 5.0, 1, INC), spec('division', 10.0, 1, INC), spec('fixed', 1.0, 1, INC)], 99.99, 1.0, {}),
    ('special-excl-21', [spec('percent', 21.0, override=INC)], 100.0, 1.0, {'special_mode': 'total_excluded'}),
    ('special-incl-21', [spec('percent', 21.0, override=EXC)], 121.0, 1.0, {'special_mode': 'total_included'}),
    ('special-excl-mix', [spec('percent', 10.0, 1, INC), spec('percent', 10.0, 2, EXC)], 110.0, 1.0, {'special_mode': 'total_excluded'}),
    ('special-incl-fixed', [spec('fixed', 1.0, 1, EXC), spec('percent', 10.0, 2, EXC)], 122.0, 1.0, {'special_mode': 'total_included'}),
    ('doc-incl', [spec('percent', 21.0), spec('percent', 6.0, 2)], 127.0, 1.0, {'document_tax_mode': INC}),
    ('doc-excl-company-incl', [spec('percent', 21.0)], 100.0, 1.0, {'document_tax_mode': EXC, 'company_price_include': INC}),
    ('company-incl', [spec('percent', 21.0), spec('fixed', 2.0, 2)], 100.0, 1.0, {'company_price_include': INC}),
    ('company-incl-override-excl', [spec('percent', 21.0, override=EXC)], 100.0, 1.0, {'company_price_include': INC}),
    ('jpy', [spec('percent', 10.0, override=INC)], 1234.0, 3.0, {'currency_name': 'JPY'}),
    ('kwd', [spec('percent', 15.0, override=INC), spec('fixed', 0.125, 2, INC)], 12.345, 2.0, {'currency_name': 'KWD'}),
]

def gen_spec():
    amount_type = rng.choice(['percent', 'percent', 'division', 'fixed'])
    return spec(
        amount_type,
        gen_amount(amount_type),
        rng.choice([1, 1, 2, 3, 5, 10]),
        rng.choice([None, None, INC, INC, EXC]),
        rng.choice([True, True, False]),
    )


cases = []
for n, (label, specs, price_unit, quantity, kwargs) in enumerate(PINNED):
    cases.append(run_case(f'price-included-{n:03d}', specs, price_unit, quantity, **kwargs))

for n in range(len(PINNED), meta['cases']):
    specs = [gen_spec() for _ in range(rng.choice([1, 1, 2, 2, 3]))]
    kwargs = {
        'currency_name': rng.choice(['USD', 'USD', 'USD', 'JPY', 'KWD']),
        'company_price_include': rng.choice([INC, EXC]),
        'document_tax_mode': rng.choice([None, None, INC, EXC]),
        'special_mode': rng.choice([False, False, 'total_excluded', 'total_included']),
    }
    cases.append(run_case(f'price-included-{n:03d}', specs, gen_price(), gen_quantity(), **kwargs))

write_doc('price-included', GENERATOR, cases)
