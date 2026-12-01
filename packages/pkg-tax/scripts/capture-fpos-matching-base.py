# Builders of the `fpos-matching` scope, used after capture-fpos-common.py: they turn a declarative case
# spec into real records (countries and states of `base`, companies, country groups, partners and fiscal
# positions created in the disposable database), call Odoo, and return the input and output read back
# from the records after a flush and a cache reset. Database ids become symbolic names: countries are
# `res.country.code`, states `<country>-<state code>`, companies `co_*`, groups `EU` (base.europe) or
# `grp_NN`, fiscal positions `fp_NN` (numbered per case in creation order).
from odoo.exceptions import ValidationError

Country, State, Group = env['res.country'], env['res.country.state'], env['res.country.group']  # noqa: F821
# `no_vat_validation` (base/models/res_partner.py `_run_vat_checks`, the key for API pushes) keeps the VAT
# formatting but skips the syntax check, so vats such as '/' or a foreign number are stored; the stored
# value is what a case records. One- and two-character vats other than '/', 'na' and 'NA' (for example 'Na',
# 'B', 'DE') are still rejected by Odoo, so the pools hold none; 'NA ' and 'B12' stand for them.
VAT_CTX = {'no_vat_validation': True}
Partner = env['res.partner'].with_context(**VAT_CTX)  # noqa: F821
Company = env['res.company'].with_context(**VAT_CTX)  # noqa: F821
# States that base does not have and the ported test_10_fp_country creates (country FR has none).
CREATED_STATES = {('FR', 'ST')}

# The generic chart loaded by `account` brings two active positions; they are archived so that `search`
# in `_get_fiscal_position` only sees what a case creates. Nothing is persisted (rolled back at the end).
Fiscal.with_context(active_test=False).search([]).write({'active': False})  # noqa: F821
if Fiscal.search_count([]):  # noqa: F821
    sys.exit('refusing to capture: active fiscal positions remain')

co_main = company
co_parent = Company.create({'name': 'fpos-co-parent'})
co_child = Company.create({'name': 'fpos-co-child', 'parent_id': co_parent.id})
COMPANIES = {'co_main': co_main, 'co_parent': co_parent, 'co_child': co_child}
company_sym = {c.id: name for name, c in COMPANIES.items()}
EU = env.ref('base.europe')  # noqa: F821
EU_CODES = sorted(EU.country_ids.mapped('code'))


def country(code):
    record = Country.search([('code', '=', code)])
    if len(record) != 1:
        sys.exit(f'refusing to capture: country {code} is not in base')
    return record


def state(code, scode):
    record = State.search([('country_id.code', '=', code), ('code', '=', scode)])
    if not record and (code, scode) in CREATED_STATES:
        record = State.create({'name': 'State', 'code': scode, 'country_id': country(code).id})
    if len(record) != 1:
        sys.exit(f'refusing to capture: state {code}-{scode} is not in base')
    return record


def state_sym(record):
    return f'{record.country_id.code}-{record.code}' if record else None


def char(value):
    """A Char field as read: `False` (NULL) is `null`, any string is kept as stored."""
    return None if value is False else value


def make_partner(spec, co):
    vals = {'name': 'fpos-matching-partner'}
    if spec.get('country'):
        vals['country_id'] = country(spec['country']).id
    if spec.get('state'):
        vals['state_id'] = state(*spec['state']).id
    for key in ('zip', 'vat'):
        if spec.get(key) is not None:
            vals[key] = spec[key]
    return Partner.create(vals)


def partner_json(record, co, groups, fp_sym):
    """The partner as the caller reads it: `countryGroupIds` is membership of the groups of the case."""
    country_id = record.country_id
    manual = record.with_company(co).property_account_position_id
    return {
        'countryId': country_id.code or None,
        'stateId': state_sym(record.state_id),
        'zip': char(record.zip),
        'vat': char(record.vat),
        'countryGroupIds': [sym for group, sym in groups if country_id and country_id in group.country_ids],
        'manualFiscalPositionId': fp_sym[manual.id] if manual else None,
    }


def make_fpos(spec, groups):
    vals = {
        'name': 'fpos-matching', 'company_id': COMPANIES[spec.get('company', 'co_main')].id,
        'sequence': spec.get('sequence', 10), 'auto_apply': spec.get('auto', True), 'vat_required': spec.get('vatRequired', False),
    }
    for key, field in (('zipFrom', 'zip_from'), ('zipTo', 'zip_to')):
        if spec.get(key) is not None:
            vals[field] = spec[key]
    if spec.get('states'):
        vals['state_ids'] = [(6, 0, [state(*s).id for s in spec['states']])]
    if spec.get('country'):
        vals['country_id'] = country(spec['country']).id
    if spec.get('group') is not None:
        vals['country_group_id'] = (EU if spec['group'] == 'EU' else groups[spec['group']][0]).id
    return Fiscal.create(vals)  # noqa: F821


def fpos_json(record, fp_sym, group_sym):
    group = record.country_group_id
    return {
        'id': fp_sym[record.id], 'sequence': record.sequence, 'companyId': company_sym[record.company_id.id],
        'companyParentIds': [company_sym[i] for i in record.company_id.parent_ids.ids],
        'autoApply': record.auto_apply, 'vatRequired': record.vat_required,
        'zipFrom': char(record.zip_from), 'zipTo': char(record.zip_to),
        'stateIds': [state_sym(s) for s in record.state_ids], 'countryId': record.country_id.code or None,
        'countryGroupId': group_sym[group.id] if group else None,
        'countryGroupExcludeStateIds': [state_sym(s) for s in group.exclude_state_ids],
    }


def run_case(name, spec):
    """Create the records of `spec`, call Odoo, return the case. `spec['call']` is `get` or `first`."""
    co = COMPANIES[spec.get('company', 'co_main')]
    # `chart_template_load` stops res.company.write from installing the l10n module of the new country
    # (account/models/company.py install_l10n_modules); the country and the vat are stored as usual.
    co.with_context(chart_template_load=True, **VAT_CTX).write({'country_id': country(spec['ccountry']).id if spec.get('ccountry') else False, 'vat': spec.get('cvat') or False})
    groups = [(Group.create({'name': 'fpos-matching-group', 'country_ids': [(6, 0, [country(c).id for c in g['countries']])],
                             'exclude_state_ids': [(6, 0, [state(*s).id for s in g.get('exclude', [])])]}), f'grp_{n:02d}')
              for n, g in enumerate(spec.get('groups', []), start=1)]
    group_sym = {group.id: sym for group, sym in groups}
    group_sym[EU.id] = 'EU'
    group_pairs = [(g, s) for g, s in groups] + ([(EU, 'EU')] if any(f.get('group') == 'EU' for f in spec['fpos']) else [])
    fiscals = []
    for fspec in spec['fpos']:
        fiscals.append(make_fpos(fspec, groups))
    partner = make_partner(spec['partner'], co) if spec.get('partner') else Partner.browse()
    delivery = make_partner(spec['delivery'], co) if spec.get('delivery') else None
    for record, pspec in ((partner, spec.get('partner')), (delivery, spec.get('delivery'))):
        if record and pspec.get('manual') is not None:
            record.with_company(co).property_account_position_id = fiscals[pspec['manual']].id
    fp_sym = {f.id: f'fp_{n:02d}' for n, f in enumerate(fiscals, start=1)}
    flush()
    fiscal_env = Fiscal.with_company(co)  # noqa: F821
    all_active = fiscal_env.search([])
    if spec['call'] == 'first':
        recordset = fiscal_env.browse([fiscals[i].id for i in spec['order']])
        result = recordset._get_first_matching_fpos(partner)
        listed = recordset
    else:
        result = fiscal_env._get_fiscal_position(partner, delivery)
        listed = all_active
    inp = {'fiscalPositions': [fpos_json(f, fp_sym, group_sym) for f in listed], 'partner': partner_json(partner, co, group_pairs, fp_sym) if partner else None}
    if spec['call'] == 'get':
        company_json = {'countryId': co.country_id.code or None, 'vat': char(co.vat),
                        'parentIds': [company_sym[i] for i in co.parent_ids.ids], 'euCountryCodes': EU_CODES}
        inp = {'call': 'getFiscalPosition', 'company': company_json,
               'delivery': partner_json(delivery, co, group_pairs, fp_sym) if delivery else None, **inp}
    else:
        inp = {'call': 'getFirstMatchingFpos', **inp}
    Fiscal.with_context(active_test=False).search([]).write({'active': False})  # noqa: F821
    return {'name': name, 'input': inp, 'output': {'fiscalPositionId': fp_sym[result.id] if result else None}}


def zip_case(name, raw_from, raw_to):
    """Create a position with raw zip values: the stored values and whether `_check_zip` accepted them."""
    vals = {'name': 'fpos-matching-zip', 'company_id': co_main.id}
    for field, value in (('zip_from', raw_from), ('zip_to', raw_to)):
        if value is not None:
            vals[field] = value
    try:
        with env.cr.savepoint():  # noqa: F821
            record = Fiscal.create(vals)  # noqa: F821
            flush()
        stored = {'zipFrom': char(record.zip_from), 'zipTo': char(record.zip_to)}
        record.write({'active': False})
    except ValidationError:
        stored = None
    return {'name': name, 'input': {'call': 'zipConfig', 'zipFrom': raw_from, 'zipTo': raw_to}, 'output': {'valid': stored is not None, 'stored': stored}}
