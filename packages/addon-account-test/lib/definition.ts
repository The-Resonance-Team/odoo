export const CODE_EXEC_DEFAULT = `\
res = []
cr.execute("select id, code from account_journal")
for record in cr.dictfetchall():
    res.append(record['code'])
result = res
`;

export type AccountingAssertTestDefinition = {
  name: string;
  desc: string | null;
  codeExec: string;
  active: boolean;
  sequence: number;
};

export type AccountingAssertTestInput = {
  name: string;
  desc?: string | null;
  codeExec?: string | null;
  active?: boolean | null;
  sequence?: number | null;
};

export function normalizeAccountingAssertTest(
  input: AccountingAssertTestInput,
): AccountingAssertTestDefinition {
  return {
    name: input.name,
    desc: input.desc ?? null,
    codeExec: input.codeExec ?? CODE_EXEC_DEFAULT,
    active: input.active ?? true,
    sequence: input.sequence ?? 10,
  };
}

export type AccountingAssertTestRecord = {
  key: string;
  sequence: number;
  name: string;
  desc: string;
  codeExec: string;
};

// Active records shipped by Odoo 20 account_test (data/accounting_assert_test_data.xml).
// Commented-out records in Odoo (account_test_04, account_test_08) are intentionally omitted.
export const ACCOUNTING_ASSERT_TEST_DATA: readonly AccountingAssertTestRecord[] = [
  {
    key: 'account_test_01',
    sequence: 1,
    name: 'Test 1: General balance',
    desc: 'Check the balance: Debit sum = Credit sum',
    codeExec: `sql="""SELECT
sum(debit)-sum(credit) as balance
FROM  account_move_line 
"""
cr.execute(sql)
result=[]
res= cr.dictfetchall()
if res[0]['balance']!=0.0 and res[0]['balance'] is not None:
  result.append(_('* The difference of the balance is: '))
  result.append(res)
`,
  },
  {
    key: 'account_test_03',
    sequence: 3,
    name: 'Test 3: Movement lines',
    desc: 'Check if movement lines are balanced and have the same date and period',
    codeExec: `order_columns=['am_date','ml_date','am.date','ml.date','am.id']
sql="""SELECT
  am.id as move_id,
  sum(debit)-sum(credit) as balance,
  am.date,
  ml.date,
  am.date as am_date,
  ml.date as ml_date
FROM account_move am, account_move_line ml
WHERE
  ml.move_id = am.id
GROUP BY am.name, am.id, am.state, am.date, ml.date,am.date, ml.date,am.date, ml.date
HAVING abs(sum(ml.debit-ml.credit)) <> 0 or am.date!=ml.date or (am.date!=ml.date)
"""
cr.execute(sql)
res = cr.dictfetchall()
if res:
    res.insert(0,_('* The test failed for these movement lines:'))
result = res

`,
  },
  {
    key: 'account_test_05',
    sequence: 5,
    name: 'Test 5.1\u00a0: Payable and Receivable accountant lines of reconciled invoices',
    desc: 'Check that reconciled invoice for Sales/Purchases has reconciled entries for Payable and Receivable Accounts',
    codeExec: `res = []
cr.execute("SELECT distinct inv.number,inv.id from account_invoice inv, account_move m, account_move_line ml, account_account a where m.id=ml.move_id and ml.account_id=a.id and a.account_type in ('asset_receivable','liability_payable') and inv.move_id=m.id and ml.reconciled is true;")
records= cr.dictfetchall()
rec = [r['id'] for r in records]
res = reconciled_inv()
invoices = set(rec).difference(set(res))
result = [rec for rec in records if rec['id'] in invoices]
if result:
    result.insert(0,_('* Invoices that need to be checked: '))
`,
  },
  {
    key: 'account_test_05_2',
    sequence: 6,
    name: 'Test 5.2\u00a0: Reconcilied invoices and Payable/Receivable accounts',
    desc: 'Check that reconciled account moves, that define Payable and Receivable accounts, are belonging to reconciled invoices',
    codeExec: `res = reconciled_inv()
result=[]
if res:
    cr.execute("SELECT distinct inv.number,inv.id from account_invoice inv, account_move_line ml, account_account a, account_move m where m.id=ml.move_id and inv.move_id=m.id and inv.id=inv.move_id and ml.reconciled is false and a.account_type in ('asset_receivable','liability_payable') and ml.account_id=a.id and inv.id in %s",(tuple(res),))
    records = cr.dictfetchall()
    result = [rec for rec in records]
    if result:
        result.insert(0,_('* Invoices that need to be checked: '))
`,
  },
  {
    key: 'account_test_06',
    sequence: 7,
    name: 'Test 6\u00a0: Invoices status',
    desc: "Check that paid/reconciled invoices are not in 'Open' state",
    codeExec: `
from odoo import _
res = []
column_order = ['number','id','name','state']
if reconciled_inv():
  cr.execute("select inv.name,inv.state,inv.id,inv.number from account_invoice inv where inv.state!='paid' and id in %s", (tuple(reconciled_inv()),))
  res = cr.dictfetchall()
result = res
if result:
    result.insert(0,_('* Invoices that need to be checked: '))
`,
  },
  {
    key: 'account_test_07',
    sequence: 8,
    name: 'Test 7: Closing balance on bank statements',
    desc: 'Check on bank statement that the Closing Balance = Starting Balance + sum of transactions',
    codeExec: `column_order = ['name','difference']
cr.execute("SELECT s.balance_start+sum(m.amount)-s.balance_end_real as difference, s.name from account_bank_statement s inner join account_bank_statement_line m on m.statement_id=s.id group by s.id, s.balance_start, s.balance_end_real,s.name having abs(s.balance_start+sum(m.amount)-s.balance_end_real) > 0.000000001;")
result = cr.dictfetchall()
if result:
    result.insert(0,_('* Unbalanced bank statement that need to be checked: '))
`,
  },
];
