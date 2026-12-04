# Scope `fpos-mapping`: `account.fiscal.position.map_tax`, `map_account` and the computed `tax_map` and
# `account_map` (account/models/partner.py:106-118, :161-178) on real records. Used after capture-fpos-common.py.
#
# 120 tax cases (eleven buckets, in turn) and 80 account cases (six buckets, in turn). The first fiscal
# position of a tax case is the one mapped with; the others only give the taxes more fiscal positions.
GENERATOR = 'fpos-mapping-random-v1'
CALL = ('account.fiscal.position.map_tax(taxes) and map_account(account) on real records, '
        'with the computed tax_map and account_map read back; the empty position is account.fiscal.position.browse()')
TAX_CASES = 120
TAX_BUCKETS = ['empty-position', 'unmapped-no-fpos', 'unmapped-own-fpos', 'unmapped-other-fpos', 'mapped-one',
               'mapped-several', 'two-sources-one-dest', 'duplicate-input', 'map-wins', 'dest-is-input', 'empty-taxes']
ACCOUNT_BUCKETS = ['plain', 'repeat', 'self', 'chain', 'empty-position', 'null-query']
account_codes = iter(range(991000, 999999))


def tax_structure(bucket):
    """(taxes, fiscal positions, {dest: [originals]}, {fpos index: [taxes]}, query, empty position) by tax index."""
    n_tax = rng.randint(5, 10)
    idx = rng.sample(range(n_tax), n_tax)
    a, b, c, d, e = idx[:5]
    dests, extra, query, empty = {b: [a]}, {}, [], False
    if bucket == 'empty-position':
        extra, query, empty = {1: [c]}, [a, b, c, d], True
    elif bucket == 'unmapped-no-fpos':
        query = [a, d, e]
    elif bucket == 'unmapped-own-fpos':
        dests, query = {b: [a], c: []}, [b, c, d]
    elif bucket == 'unmapped-other-fpos':
        extra, query = {1: [c]}, [c, d, a]
    elif bucket == 'mapped-one':
        query = [a, d]
    elif bucket == 'mapped-several':
        dests = {x: [a] for x in rng.sample([b, c, d], rng.randint(2, 3))}
        query = [a, e]
    elif bucket == 'two-sources-one-dest':
        dests, query = {c: [a, b]}, [a, b, d]
    elif bucket == 'duplicate-input':
        query = [d, a, d, a, e]
    elif bucket == 'map-wins':
        extra, query = {1: [a]}, [a, c]
    elif bucket == 'dest-is-input':
        dests, query = {b: [a], c: [b]}, [a, b, c]
    elif bucket == 'empty-taxes':
        extra = {1: [c]}
    if bucket != 'empty-taxes':
        query += rng.sample(idx[5:], rng.randint(0, min(2, n_tax - 5)))
        rng.shuffle(query)
    return n_tax, rng.randint(2, 4), dests, extra, query, empty


def tax_case(n, bucket):
    n_tax, n_fpos, dests, extra, query, empty = tax_structure(bucket)
    name = f'fpos-map-tax-{n:03d}'
    taxes = [Tax.create({'name': f'{name}-t{i}', 'amount_type': 'percent', 'amount': 1.0 + i, 'type_tax_use': 'sale',
                         'sequence': rng.choice([1, 1, 3, 10])}) for i in range(n_tax)]
    fiscals = [Fiscal.create({'name': f'{name}-f{i}', 'company_id': company.id, 'sequence': i}) for i in range(n_fpos)]
    for dest, originals in dests.items():
        taxes[dest].original_tax_ids = [Command.set([taxes[o].id for o in originals])]
    fiscals[0].tax_ids = [Command.set([taxes[d].id for d in dests])]
    for position, members in extra.items():
        fiscals[position].tax_ids = [Command.set([taxes[m].id for m in members])]
    flush()
    tax_sym, fp_sym = symbols('tax', taxes), symbols('fp', fiscals)
    fiscal = fiscals[0]
    tax_map = {tax_sym[int(key)]: [tax_sym[v] for v in values] for key, values in fiscal.tax_map.items()}
    queried = Tax.browse([taxes[i].id for i in query])
    mapped = (Fiscal.browse() if empty else fiscal).map_tax(queried)
    return {
        'name': name,
        'input': {
            'fiscalPosition': None if empty else {'id': fp_sym[fiscal.id], 'taxMap': tax_map},
            'destTaxes': [{'id': tax_sym[t.id], 'originalTaxIds': [tax_sym[o.id] for o in t.original_tax_ids]} for t in fiscal.tax_ids],
            'taxes': [{'id': tax_sym[t.id], 'fiscalPositionIds': [fp_sym[f.id] for f in t.fiscal_position_ids]} for t in queried],
        },
        'output': {'computedTaxMap': tax_map, 'taxIds': [tax_sym[i] for i in mapped.ids]},
    }


def account_structure(bucket):
    """(account count, lines as (src, dest) account indices, query with None for the empty account, empty position)."""
    n_acc = rng.randint(5, 8)
    a, b, c, d, e = rng.sample(range(n_acc), 5)
    lines, empty = [(a, b), (c, d)], False
    if bucket == 'repeat':
        lines = [(a, b), (c, d), (a, e)]
    elif bucket == 'self':
        lines = [(a, a), (b, c)]
    elif bucket == 'chain':
        lines = [(a, b), (b, c)]
    elif bucket in ('empty-position', 'null-query'):
        lines, empty = [(a, b)], bucket == 'empty-position'
    lines = list(dict.fromkeys(lines))  # one line per (source, destination): unique constraint
    query = [src for src, _ in lines] + [rng.randrange(n_acc) for _ in range(rng.randint(1, 3))]
    if bucket == 'null-query' or rng.random() < 0.1:
        query.append(None)
    rng.shuffle(query)
    return n_acc, lines, query, empty


def account_case(n, bucket):
    n_acc, lines, query, empty = account_structure(bucket)
    name = f'fpos-map-account-{n:03d}'
    accounts = [Account.create({'code': str(next(account_codes)), 'name': f'{name}-a{i}', 'account_type': 'expense'}) for i in range(n_acc)]
    fiscal = Fiscal.create({
        'name': name, 'company_id': company.id,
        'account_ids': [Command.create({'account_src_id': accounts[s].id, 'account_dest_id': accounts[t].id}) for s, t in lines],
    })
    flush()
    sym = symbols('acc', accounts)
    account_map = {sym[int(key)]: sym[value] for key, value in fiscal.account_map.items()}
    position = Fiscal.browse() if empty else fiscal
    mapped = [position.map_account(Account.browse(accounts[i].id if i is not None else False)).id for i in query]
    return {
        'name': name,
        'input': {
            'fiscalPosition': None if empty else {'id': 'fp_01', 'accountMap': account_map},
            'lines': [{'srcId': sym[l.account_src_id.id], 'destId': sym[l.account_dest_id.id]} for l in fiscal.account_ids],
            'accounts': [None if i is None else sym[accounts[i].id] for i in query],
        },
        'output': {'computedAccountMap': account_map, 'accountIds': [sym[i] if i else None for i in mapped]},
    }


cases = [tax_case(n, TAX_BUCKETS[n % len(TAX_BUCKETS)]) for n in range(TAX_CASES)]
cases += [account_case(n, ACCOUNT_BUCKETS[n % len(ACCOUNT_BUCKETS)]) for n in range(meta['cases'] - TAX_CASES)]
write_fpos_doc('fpos-mapping', 'fpos-mapping', GENERATOR, CALL, cases)
