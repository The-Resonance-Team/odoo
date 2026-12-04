#!/usr/bin/env python3
"""Extracts the scenarios of odoo-old/addons/account/tests/test_taxes_tax_totals_summary.py into
tax-totals-ported.json, so the ported cases are the generators' own documents and expected numbers.

    ODOO_OLD=<odoo-old checkout> python3 extract-tax-totals-cases.py > tax-totals-ported.json

The test module is imported with a stub of `TestTaxCommon` (no database): taxes, tax groups, currencies,
`init_document`, `populate_document` and the cash rounding record are plain objects, and each generator
runs to the end, recording a snapshot of the document at every `populate_document` call (the generators
change the tax groups and the rounding method between yields). A scenario that touches anything the stub
does not know raises, so nothing is skipped silently. Reverse-charge scenarios (repartition lines, #70)
are listed as deferred. Floats are written as Python repr, so they round-trip exactly.
"""
import copy
import json
import os
import sys
import types

ODOO_OLD = os.environ.get('ODOO_OLD', '/home/xiro/workspace/odoo-rewrite/odoo-old')
TEST_FILE = os.path.join(ODOO_OLD, 'addons/account/tests/test_taxes_tax_totals_summary.py')


class Record:
    """A stand-in for an Odoo record with free attributes."""

    def __init__(self, **values):
        self.__dict__.update(values)


class TaxSet:
    def __init__(self, taxes):
        object.__setattr__(self, 'taxes', list(taxes))

    def __add__(self, other):
        return TaxSet(self.taxes + other.taxes)

    def __iter__(self):
        return iter(self.taxes)

    @property
    def ids(self):
        return [t.id for t in self.taxes]

    def __setattr__(self, name, value):
        for tax in self.taxes:
            setattr(tax, name, value)


class FakeTax(Record):
    def __setattr__(self, name, value):
        # `tax.tax_group_id = group` writes the many2one: the generators' groups are the only ones.
        super().__setattr__('tax_group' if name == 'tax_group_id' else name, value)


def snapshot_tax(tax):
    group = tax.tax_group
    out = {
        'id': tax.id,
        'sequence': tax.sequence,
        'amountType': tax.amount_type,
        'includeBaseAmount': tax.include_base_amount,
    }
    if tax.amount_type == 'group':
        out['children'] = [snapshot_tax(c) for c in tax.children]
        return out
    out.update({
        'amount': tax.amount,
        'isBaseAffected': tax.is_base_affected,
        'priceIncludeOverride': tax.price_include_override or None,
        'taxGroup': {
            'id': group.id, 'name': group.name, 'sequence': group.sequence,
            'precedingSubtotal': group.preceding_subtotal or None,
            'posReceiptLabel': group.pos_receipt_label or None,
        },
    })
    return out


class Env:
    def __init__(self):
        self.company = Record(tax_calculation_rounding_method='round_per_line',
                              currency_id=Record(id=1, name='USD', rounding=0.01, decimal_places=2))

    def __getitem__(self, model):
        if model == 'account.cash.rounding':
            return Record(create=lambda values: Record(**values))
        if model == 'account.tax.group':
            # Odoo ids are not reproducible: groups are 1..9 in creation order, `sequence` is stored as an integer.
            return Record(create=lambda rows: [
                Record(id=i + 1, name=row['name'], sequence=int(row['sequence']), preceding_subtotal=False,
                       pos_receipt_label=False) for i, row in enumerate(rows)])
        raise NotImplementedError(f'env[{model!r}] is not stubbed')


class StubTestTaxCommon:
    """What the generators use of TestTaxCommon (account/tests/common.py)."""

    @classmethod
    def setUpClass(cls):
        cls.tax_number = 0
        cls.env = Env()
        cls.company_data = {'default_account_revenue': Record(id=1), 'default_account_expense': Record(id=2)}

    @classmethod
    def setup_other_currency(cls, code, **kwargs):
        return Record(id=2, name=code, rounding=0.01, decimal_places=2)

    def _tax(self, amount_type, amount, kwargs):
        self.tax_number += 1
        groups = self.tax_groups
        group = kwargs.pop('tax_group_id', None)
        if isinstance(group, int):
            group = next(g for g in groups if g.id == group)
        values = {
            'sequence': 1, 'include_base_amount': False, 'is_base_affected': True, 'price_include_override': False,
            **kwargs,
        }
        # `_compute_tax_group_id` searches the first group: the lowest sequence, here tax_groups[0].
        return TaxSet([FakeTax(id=self.tax_number, amount_type=amount_type, amount=amount,
                               tax_group=group or groups[0], **values)])

    def percent_tax(self, amount, **kwargs):
        return self._tax('percent', amount, kwargs)

    def division_tax(self, amount, **kwargs):
        return self._tax('division', amount, kwargs)

    def fixed_tax(self, amount, **kwargs):
        return self._tax('fixed', amount, kwargs)

    def group_of_taxes(self, taxes, **kwargs):
        self.tax_number += 1
        values = {'sequence': 1, 'include_base_amount': False, **kwargs}
        return TaxSet([FakeTax(id=self.tax_number, amount_type='group', children=list(taxes),
                               tax_group=self.tax_groups[0], **values)])

    def with_tax_calculation_rounding_method(self, rounding_method):
        self.env.company.tax_calculation_rounding_method = rounding_method
        return _Noop()

    def init_document(self, lines, currency=None, rate=None, cash_rounding=None):
        return {'currency': currency or self.currency, 'rate': rate if rate is not None else 1.0,
                'lines': lines, 'cash_rounding': cash_rounding}

    def populate_document(self, params):
        lines, live = [], []
        for line in params['lines']:
            taxes = line.get('tax_ids')
            lines.append({
                'priceUnit': line['price_unit'],
                'quantity': line.get('quantity', 1.0),
                'discount': line.get('discount', 0.0),
                'taxes': [snapshot_tax(t) for t in (taxes or [])],
            })
            live.append(list(taxes or []))
        cash = params['cash_rounding']
        currency = params['currency']
        return {'_live': live, '_snapshot': {
            'currency': {'id': currency.id, 'rounding': currency.rounding, 'decimalPlaces': currency.decimal_places},
            'companyCurrency': {'id': self.currency.id, 'rounding': self.currency.rounding,
                                'decimalPlaces': self.currency.decimal_places},
            'rate': params['rate'],
            'companyRoundingMethod': self.env.company.tax_calculation_rounding_method,
            'lines': lines,
            'cashRounding': None if cash is None else {
                'rounding': cash.rounding, 'strategy': cash.strategy, 'roundingMethod': cash.rounding_method},
        }}

    def subTest(self, **kwargs):
        return _Noop()


class _Noop:
    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False


def install_stubs():
    for name in ('odoo', 'odoo.addons', 'odoo.addons.account', 'odoo.addons.account.tests', 'odoo.tests'):
        sys.modules[name] = types.ModuleType(name)


    class Command:
        @staticmethod
        def create(values):
            raise NotImplementedError(f'repartition lines (reverse charge, #70): {values}')

        set = clear = link = unlink = update = delete = create

    sys.modules['odoo'].Command = Command
    sys.modules['odoo.addons.account.tests.common'] = types.ModuleType('common')
    sys.modules['odoo.addons.account.tests.common'].TestTaxCommon = StubTestTaxCommon
    sys.modules['odoo.tests'].tagged = lambda *args: (lambda cls: cls)


def refresh_groups(snapshot, live):
    """The tax details are computed when the document is populated, but the summary reads the tax group
    of each tax when it runs: the generators reassign the groups in between (`different_tax_group`)."""
    def refresh(tax_snapshot, tax):
        if tax.amount_type == 'group':
            for child_snapshot, child in zip(tax_snapshot['children'], tax.children):
                refresh(child_snapshot, child)
        else:
            tax_snapshot['taxGroup'] = snapshot_tax(tax)['taxGroup']

    for line, taxes in zip(snapshot['lines'], live):
        for tax_snapshot, tax in zip(line['taxes'], taxes):
            refresh(tax_snapshot, tax)


def camel(key):
    head, *rest = key.split('_')
    return head + ''.join(word.capitalize() for word in rest)


def convert_expected(value, key=None):
    if isinstance(value, dict):
        return {camel(k): convert_expected(v, k) for k, v in value.items()}
    if isinstance(value, list):
        return [convert_expected(v) for v in value]
    if key in ('display_base_amount', 'display_base_amount_currency') and value is False:
        return None
    return value


def main():
    install_stubs()
    source = open(TEST_FILE).read()
    module = types.ModuleType('test_taxes_tax_totals_summary')
    exec(compile(source, TEST_FILE, 'exec'), module.__dict__)
    test_class = module.TestTaxesTaxTotalsSummary
    names = sorted(n for n in dir(test_class) if n.startswith('_test_') and callable(getattr(test_class, n)))
    scenarios, deferred = [], []
    for name in names:
        test_class.setUpClass()
        instance = test_class()
        found = []
        try:
            produced = getattr(instance, name)()
            # Some generators return one `(document, expected)` pair, the others yield `(index, ...)`.
            # The generators are consumed lazily: the tax groups they reassign are read at each yield.
            if isinstance(produced, tuple):
                produced = [(1, *produced)]
            for index, document, expected in produced:
                refresh_groups(document['_snapshot'], document['_live'])
                found.append({
                    'generator': name,
                    'index': index,
                    **copy.deepcopy(document['_snapshot']),
                    'expected': convert_expected(expected),
                })
        except NotImplementedError as error:
            deferred.append({'generator': name, 'reason': str(error)})
            continue
        scenarios.extend(found)
    json.dump({'source': 'addons/account/tests/test_taxes_tax_totals_summary.py', 'scenarios': scenarios,
               'deferred': deferred}, sys.stdout, indent=1, allow_nan=False)
    sys.stdout.write('\n')


if __name__ == '__main__':
    main()
