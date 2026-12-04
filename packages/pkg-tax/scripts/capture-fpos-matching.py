# Scope `fpos-matching`: `account.fiscal.position._get_fiscal_position`, `_get_first_matching_fpos` and the
# zip range constraint (account/models/partner.py:119-124, :194-201, :220-291) on real records. Used after
# capture-fpos-common.py and capture-fpos-matching-base.py. 200 cases: the pinned and ported ones first
# (names `fpos-matching-M1-*`, `-M2-*`, `-M3-*`, `-T10-*`, `-T30-*`, `-T367-*`, `-T399-*`, `-T441-*`, `-Z-*`),
# then random `get` cases by bucket, 31 `first` cases and 30 `zipConfig` cases.
GENERATOR = 'fpos-matching-random-v1'
CALL = ('account.fiscal.position._get_fiscal_position(partner, delivery), _get_first_matching_fpos(partner) and '
        'create with raw zip_from/zip_to on real records; ids are symbolic, inputs are read back from the records')
FIRST_CASES, ZIP_CASES = 31, 30

# Zips: digits of several lengths, letters, whitespace, empty, non-BMP and the digit classes of str.isdigit().
ZIPS = ['1234', '01234', '12345', '9', '10', '123', '5000', '6000', 'SW1A 1AA', 'sw1a', 'B2', ' 1234', '1234 ', '12 34',
        '😀', '𝟏𝟐', '\U00010000', '\uffff', '\ue000', '٣', '１２', '²', '', None]
NON_BMP_ZIPS = ['😀', '𝟏𝟐', '\U00010000', '\uffff', '\ue000', '\U0010ffff', 'A😀']
RANGES = [('1000', '5000'), ('0', '5000'), ('9', '10'), ('1', '12345'), ('A', 'Z'), ('SW1A', 'SW1Z'), ('sw1a', 'sw1z'),
          ('\ue000', '\U0010ffff'), ('\U00010000', '\U0010ffff'), ('\uffff', '\U00010000'), ('\ue000', '\U00010000'),
          ('😀', '😁'), ('𝟏', '𝟗'), ('٣', '٩'), ('１', '９'), ('1234', '1234'), (' 1', ' 9')]
VATS = ['/', 'na', 'NA', 'NA ', ' / ', 'n/a', '', None, 'BE0477472701', 'FR12345678901', 'NL123456782B90', 'EL123456789',
        'be0477472701', 'B12', 'GR123456789', 'US123456789', 'DEX', 'ZUÑ920208KL4']
COUNTRIES = ['BE', 'FR', 'NL', 'DE', 'US', 'GB', 'IT', 'AU', 'MX', 'GR']
STATES = [('AU', 'NSW'), ('AU', 'QLD'), ('AU', 'TAS'), ('US', 'AL'), ('US', 'AK'), ('IT', 'AL'), ('GB', 'A1')]
CHOICE_COMPANIES = ['co_main', 'co_parent', 'co_child']
BE_VAT, NL_VAT = 'BE0477472701', 'NL123456782B90'


def get(partner, fpos, delivery=None, company='co_main', ccountry=None, cvat=None, groups=()):
    return {'call': 'get', 'partner': partner, 'delivery': delivery, 'fpos': fpos, 'company': company,
            'ccountry': ccountry, 'cvat': cvat, 'groups': list(groups)}


def first(partner, fpos, order=None, company='co_main'):
    return {'call': 'first', 'partner': partner, 'fpos': fpos, 'order': order or list(range(len(fpos))), 'company': company}


def pt(country=None, zip=None, vat=None, state=None, manual=None):
    return {'country': country, 'zip': zip, 'vat': vat, 'state': state, 'manual': manual}


def fp(sequence=10, company='co_main', country=None, **kw):
    return {'sequence': sequence, 'company': company, 'country': country, **kw}


def pinned():
    """Named cases: the three mandatory ones, then the scenarios of addons/account/tests/test_fiscal_position.py."""
    domestic, export = fp(10, country='BE'), fp(20)
    be_co = {'ccountry': 'BE', 'cvat': BE_VAT}
    out = {}
    out['M1-export'] = get(pt('BE'), [domestic, export], pt('US'), **be_co)
    out['M1-eu-prefix-override'] = get(pt('BE', vat='BE0123456749'), [domestic, export], pt('US'), **be_co)
    out['M1-no-delivery'] = get(pt('BE'), [domestic, export], None, **be_co)
    out['M1-same-country-no-vat'] = get(pt('BE'), [domestic, export], pt('BE'), **be_co)
    x, y = fp(10, country='BE'), fp(20)
    out['M2-delivery-manual-wins'] = get(pt('BE', manual=1), [x, y], pt('US', manual=0), **be_co)
    out['M2-billing-manual'] = get(pt('BE', manual=1), [x, y], pt('US'), **be_co)
    out['M2-manual-not-auto-apply'] = get(pt('BE'), [x, fp(5, auto=False)], pt('US', manual=1), **be_co)
    out['M2-manual-beats-auto'] = get(pt('BE', manual=1), [x, y], None, **be_co)
    out['M2-manual-no-country'] = get(pt(None, manual=1), [x, y], None, **be_co)
    out['M2-override-drops-delivery-manual'] = get(pt('BE', vat='BE0123456749', manual=1), [x, y], pt('US', manual=0), **be_co)
    out['M2-manual-parent-company'] = get(pt('BE', manual=0), [fp(10, 'co_parent', 'BE'), fp(20, 'co_child', 'BE')], None, company='co_child')
    out['M3-child-before-sequence'] = get(pt('BE'), [fp(1, 'co_parent', 'BE'), fp(99, 'co_child', 'BE')], company='co_child')
    out['M3-same-depth-sequence'] = get(pt('BE'), [fp(20, 'co_child', 'BE'), fp(10, 'co_child', 'BE')], company='co_child')
    out['M3-sibling-company-hidden'] = get(pt('BE'), [fp(1, 'co_main', 'BE'), fp(9, 'co_child', 'BE')], company='co_child')
    out['M3-parent-visible'] = get(pt('BE'), [fp(1, 'co_parent', 'BE')], company='co_child')
    out['M3-first-depth-tie-order'] = first(pt('BE'), [fp(10, 'co_child', 'BE'), fp(10, 'co_child', 'BE'), fp(10, 'co_child', 'BE')], [2, 0, 1], 'co_child')
    out['M3-first-depth-before-sequence'] = first(pt('BE'), [fp(1, 'co_parent', 'BE'), fp(99, 'co_child', 'BE')], [0, 1], 'co_child')
    be, fr_b2b, fr_b2c = fp(10, country='BE'), fp(40, country='FR', vatRequired=True), fp(50, country='FR')
    base10 = [be, fr_b2b, fr_b2c]
    george = lambda **kw: pt('FR', vat=BE_VAT, **kw)  # noqa: E731
    zip_fp = fp(1, country='FR', vatRequired=True, zipFrom=0, zipTo=5000)
    state_fp = fp(1, country='FR', vatRequired=True, states=[('FR', 'ST')])
    out['T10-be-sequence'] = get(pt('BE'), base10)
    out['T10-zip-outside'] = get(george(zip='6000'), base10 + [zip_fp])
    out['T10-zip-inside'] = get(george(zip='1234'), base10 + [zip_fp])
    out['T10-state-missing'] = get(george(), base10 + [zip_fp, state_fp])
    out['T10-state-match'] = get(george(state=('FR', 'ST')), base10 + [zip_fp, state_fp])
    out['T10-forced'] = get(george(state=('FR', 'ST'), manual=0), base10 + [zip_fp, state_fp])
    nat = fp(10, country='BE', vatRequired=True)
    t30 = [nat, fp(20, group='EU', vatRequired=True), fp(30, group='EU'), fp(40)]
    t30co = {'ccountry': 'BE', 'cvat': BE_VAT}
    be_vat, nl_vat, nl_no, us_no = pt('BE', vat=BE_VAT), pt('NL', vat=NL_VAT), pt('NL'), pt('US')
    for n, (billing, delivery) in enumerate([(be_vat, nl_vat), (nl_vat, be_vat), (be_vat, nl_no), (nl_vat, nl_vat), (nl_no, nl_no), (us_no, us_no)], 1):
        out[f'T30-case-{n}'] = get(billing, t30, delivery, **t30co)
    out['T367-first-sequence'] = get(pt('BE', vat=BE_VAT), [fp(1, country='BE'), fp(2, country='BE')])
    for n, vat in enumerate([BE_VAT, '/', ''], 1):
        out[f'T441-vat-{n}'] = get(pt('BE', vat=vat), [fp(10, vatRequired=True), fp(20)])
    out['T399-child-sequence'] = get(pt('BE'), [fp(10, 'co_child', 'BE'), fp(20, 'co_child', 'BE')], company='co_child')
    # Code point order against UTF-16 order: Python sorts U+10000 above U+FFFF, naive JS below.
    for key, zip_value, low, high in [('above-bmp', '\U00010000', '\ue000', '\U0010ffff'), ('ffff-below-10000', '\uffff', '\ue000', '\U00010000'),
                                      ('emoji-above-ffff', '😀', '\uffff', '\U0010ffff'), ('10000-not-ffff', '\U00010000', '\ue000', '\uffff')]:
        out[f'Z-{key}'] = get(pt('BE', zip_value), [fp(10, country='BE', zipFrom=low, zipTo=high), fp(20)])
    # Raw comparison: letters, case, whitespace and lengths, with no padding of the partner zip.
    for key, zip_value, low, high in [('letters-upper', 'SW1B', 'SW1A', 'SW1Z'), ('letters-lower', 'sw1b', 'SW1A', 'SW1Z'),
                                      ('space-leading', ' 1234', '1000', '5000'), ('space-trailing', '1234 ', '1000', '5000'),
                                      ('width-short', '9', '1000', '5000'), ('width-long', '12345', '1000', '5000')]:
        out[f'Z-{key}'] = get(pt('BE', zip_value), [fp(10, country='BE', zipFrom=low, zipTo=high), fp(20)])
    out['T399-parent-depth'] = get(pt('BE'), [fp(5, 'co_parent', 'BE'), fp(10, 'co_child', 'BE'), fp(20, 'co_child', 'BE')], company='co_child')
    return {f'fpos-matching-{key}': spec for key, spec in out.items()}


def pick_partner(**kw):
    return pt(rng.choice(COUNTRIES), rng.choice(ZIPS), rng.choice(VATS), **kw)


def bucket_spec(bucket):
    c = rng.choice(COUNTRIES)
    env_co = rng.choice(CHOICE_COMPANIES)
    if bucket == 'zip':
        low, high = rng.choice(RANGES[:7] + RANGES[13:])
        return get(pt(c, rng.choice(ZIPS + ['01234', '9', '10', 'SW1B', ' 5', '5 '])), [fp(10, env_co, c, zipFrom=low, zipTo=high), fp(20, env_co)], company=env_co)
    if bucket == 'zip-non-bmp':
        low, high = rng.choice(RANGES[7:13])
        return get(pt(c, rng.choice(NON_BMP_ZIPS)), [fp(10, env_co, c, zipFrom=low, zipTo=high), fp(20, env_co)], company=env_co)
    if bucket == 'vat-required':
        return get(pt(c, vat=rng.choice(VATS)), [fp(10, env_co, vatRequired=True), fp(20, env_co)], company=env_co)
    if bucket == 'eu-prefix':
        cvat = rng.choice(VATS[7:])
        partner, delivery = pt(rng.choice(COUNTRIES[:4] + ['GR']), vat=rng.choice(VATS[4:])), pt(rng.choice(COUNTRIES))
        return get(partner, [fp(10, env_co, 'BE'), fp(20, env_co, 'FR'), fp(30, env_co, 'GR'), fp(40, env_co)],
                   delivery if rng.random() < 0.8 else None, env_co, rng.choice(COUNTRIES), cvat)
    if bucket == 'state':
        country_code, scode = rng.choice(STATES)
        st = rng.choice([None, (country_code, scode), rng.choice(STATES)])
        return get(pt(country_code, state=st), [fp(10, env_co, country_code, states=rng.sample(STATES, rng.randint(1, 2))), fp(20, env_co)], company=env_co)
    if bucket == 'group':
        country_code, scode = rng.choice(STATES)
        members = [country_code] + rng.sample(COUNTRIES, 2)
        excluded = [(country_code, scode)] if rng.random() < 0.6 else []
        st = rng.choice([None, (country_code, scode), rng.choice(STATES)])
        group = {'countries': members, 'exclude': excluded}
        if rng.random() < 0.3:
            return get(pt(rng.choice(COUNTRIES), vat=rng.choice(VATS)), [fp(10, env_co, group='EU', vatRequired=rng.random() < 0.4), fp(20, env_co)], company=env_co)
        return get(pt(rng.choice(members + ['MX']), state=st), [fp(10, env_co, group=0), fp(20, env_co)], company=env_co, groups=[group])
    if bucket == 'no-country':
        return get(pt(None, rng.choice(ZIPS), rng.choice(VATS)), [fp(10, env_co), fp(20, env_co, vatRequired=True)], pt(c) if rng.random() < 0.5 else None, env_co)
    if bucket == 'partner-null':
        return get(None, [fp(10, env_co)], company=env_co)
    if bucket == 'auto-apply-off':
        return get(pt(c), [fp(10, env_co, c, auto=False), fp(rng.choice([5, 20]), env_co, c, auto=rng.random() < 0.5), fp(30, env_co)], company=env_co)
    if bucket == 'other-company':
        return get(pt(c), [fp(1, 'co_main', c), fp(5, 'co_child', c), fp(9, 'co_parent', c)], company=rng.choice(CHOICE_COMPANIES))
    if bucket == 'manual':
        return get(pt(c, manual=rng.choice([None, 0, 1])), [fp(10, env_co, c), fp(20, env_co, auto=rng.random() < 0.5)], pt(rng.choice(COUNTRIES), manual=rng.choice([None, 0, 1])) if rng.random() < 0.7 else None,
                   env_co, c, rng.choice(VATS[7:]))
    n = rng.randint(2, 4)  # depth-sequence
    return get(pt(c), [fp(rng.choice([1, 5, 10]), rng.choice(CHOICE_COMPANIES), c) for _ in range(n)], company='co_child')


GET_BUCKETS = ['zip', 'zip-non-bmp', 'vat-required', 'eu-prefix', 'state', 'group', 'no-country',
               'partner-null', 'auto-apply-off', 'other-company', 'manual', 'depth-sequence']


def first_spec():
    c = rng.choice(COUNTRIES)
    n = rng.randint(2, 5)
    fiscals = [fp(rng.choice([1, 5, 10, 10]), rng.choice(CHOICE_COMPANIES), rng.choice([c, c, None]),
                  vatRequired=rng.random() < 0.2) for _ in range(n)]
    order = rng.sample(range(n), n)
    return first(pt(c, vat=rng.choice(VATS)), fiscals, order, rng.choice(CHOICE_COMPANIES))


ZIP_RAW = [('123', None), (None, '456'), ('123', '456'), ('456', '123'), ('', '456'), ('123', ''), ('', ''), (None, None), ('9', '10'),
           ('1', '12345'), ('12345', '1'), ('0', '5000'), (0, '5000'), (0, 5000), (0, '5'), ('٣', '12'), ('１２', '5'), ('²', '10'),
           ('①', '12'), ('𝟏', '12'), ('½', '12'), ('Ⅳ', '12'), ('SW1A', 'SW1Z'), (' 12', '5'), ('12 ', '5 '), ('😀', '😁'),
           ('\ue000', '\U0010ffff'), ('\U0010ffff', '\ue000'), ('\uffff', '\U00010000'), ('\U00010000', '\uffff')]


cases = []
for name, spec in pinned().items():
    cases.append(run_case(name, spec))
generated = meta['cases'] - FIRST_CASES - ZIP_CASES - len(cases)
for n in range(generated):
    bucket = GET_BUCKETS[n % len(GET_BUCKETS)]
    cases.append(run_case(f'fpos-matching-get-{bucket}-{n:03d}', bucket_spec(bucket)))
for n in range(FIRST_CASES):
    cases.append(run_case(f'fpos-matching-first-{n:03d}', first_spec()))
for n, (raw_from, raw_to) in enumerate(ZIP_RAW[:ZIP_CASES]):
    cases.append(zip_case(f'fpos-matching-zip-config-{n:03d}', raw_from, raw_to))
write_fpos_doc('fpos-matching', 'fpos-matching', GENERATOR, CALL, cases)
