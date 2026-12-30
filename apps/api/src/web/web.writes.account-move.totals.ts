import type { WriteClient } from './web.writes';

interface LineComputeRow {
  readonly id: bigint;
  readonly displayType: string;
  readonly balance: unknown;
  readonly debit: unknown;
  readonly credit: unknown;
  readonly amountCurrency: unknown;
  readonly amountResidualCurrency: unknown;
}

interface MoveComputeRow {
  readonly id: bigint;
  readonly moveType: string;
  readonly state: string;
  readonly accountMoveLines: readonly LineComputeRow[];
}

interface MoveComputeDelegate {
  findMany(args: {
    readonly where: { readonly id: { readonly in: bigint[] } };
    readonly select: Record<string, unknown>;
  }): Promise<MoveComputeRow[]>;
  update(args: {
    readonly where: { readonly id: bigint };
    readonly data: Record<string, unknown>;
  }): Promise<unknown>;
}

interface LineComputeDelegate {
  update(args: {
    readonly where: { readonly id: bigint };
    readonly data: Record<string, unknown>;
  }): Promise<unknown>;
}

const computeSelect = {
  id: true,
  moveType: true,
  state: true,
  accountMoveLines: {
    select: {
      id: true,
      displayType: true,
      balance: true,
      debit: true,
      credit: true,
      amountCurrency: true,
      amountResidualCurrency: true,
    },
    orderBy: [{ id: 'asc' }],
  },
} as const;

const INVOICE_TYPES = new Set([
  'out_invoice',
  'out_refund',
  'in_invoice',
  'in_refund',
  'out_receipt',
  'in_receipt',
]);
const OUTBOUND_TYPES = new Set(['in_invoice', 'out_refund', 'in_receipt']);
const TAX_TYPES = new Set(['tax', 'non_deductible_tax']);
const UNTAXED_TYPES = new Set([
  'product',
  'rounding',
  'non_deductible_product',
  'non_deductible_product_total',
]);
const NOTE_TYPES = new Set(['line_section', 'line_subsection', 'line_note']);

function num(value: unknown): number {
  if (value === null || value === undefined) return 0;
  return Number(value);
}

/**
 * Line balance/debit/credit consistency from Odoo 20
 * account_move_line.py:841-860 (_compute_balance), :857-860
 * (_compute_debit_credit) and :1800-1810 (_inverse_debit, _inverse_credit).
 * A nonzero balance is authoritative; otherwise debit - credit supplies the
 * balance and the two sides are canonicalized. Note/section lines carry zeros.
 * amount_currency is left untouched: deriving it needs a currency rate.
 */
function lineAmounts(row: LineComputeRow): {
  readonly balance: number;
  readonly debit: number;
  readonly credit: number;
} {
  if (NOTE_TYPES.has(row.displayType)) {
    return { balance: 0, debit: 0, credit: 0 };
  }
  let balance = num(row.balance);
  let debit = num(row.debit);
  let credit = num(row.credit);
  if (balance !== 0) {
    debit = balance > 0 ? balance : 0;
    credit = balance < 0 ? -balance : 0;
  } else if (debit !== 0 || credit !== 0) {
    balance = debit - credit;
    debit = balance > 0 ? balance : 0;
    credit = balance < 0 ? -balance : 0;
  }
  return { balance, debit, credit };
}

/**
 * Recomputes the stored line amount consistency and the header totals of
 * account.move in the parent write transaction.
 * Odoo 20: account_move.py:1196-1203 (_compute_direction_sign), :1210-1273
 * (_compute_amount), account_move_line.py:841-860, :857-860, :1800-1810.
 *
 * Exact limits (no guessing outside stored line data):
 * - amount_untaxed, amount_tax and amount_total use the document-currency
 *   amount_currency of lines, split by display_type only for invoice-like
 *   move_types; non-invoice entries sum amount_currency of debit lines.
 * - amount_residual is recomputed only for posted moves, from the stored
 *   amount_residual_currency of payment_term lines (-sign * sum). Draft and
 *   cancel moves keep their stored residual because Odoo's draft branch reads
 *   tax_totals, which is not served here.
 * - No tax repartition, tax_totals, fiscal position, cash rounding, rounding
 *   line classification ('rounding' with a repartition is treated as untaxed),
 *   currency rate / amount_currency recomputation, payment-term line
 *   synchronization, reconciliation or sequence generation. The signed
 *   companion amount columns on AccountMove are left untouched.
 */
export async function syncAccountMoveAmounts(
  tx: WriteClient,
  moveIds: readonly bigint[],
): Promise<void> {
  if (moveIds.length === 0) return;
  const moveDelegate = tx.accountMove;
  const lineDelegate = tx.accountMoveLine;
  if (moveDelegate === undefined || moveDelegate === null) {
    throw new Error('Prisma delegate accountMove is missing');
  }
  if (lineDelegate === undefined || lineDelegate === null) {
    throw new Error('Prisma delegate accountMoveLine is missing');
  }
  const moveClient = moveDelegate as MoveComputeDelegate;
  const lineClient = lineDelegate as LineComputeDelegate;
  const moves = await moveClient.findMany({
    where: { id: { in: [...moveIds] } },
    select: computeSelect,
  });
  const lineUpdates: {
    readonly where: { readonly id: bigint };
    readonly data: Record<string, unknown>;
  }[] = [];
  const moveUpdates: {
    readonly where: { readonly id: bigint };
    readonly data: Record<string, unknown>;
  }[] = [];

  for (const move of moves) {
    const sign = move.moveType === 'entry' || OUTBOUND_TYPES.has(move.moveType) ? 1 : -1;
    const isInvoice = INVOICE_TYPES.has(move.moveType);
    let totalUntaxedCurrency = 0;
    let totalTaxCurrency = 0;
    let totalCurrency = 0;
    let totalResidualCurrency = 0;

    for (const line of move.accountMoveLines) {
      const amounts = lineAmounts(line);
      if (
        amounts.balance !== num(line.balance) ||
        amounts.debit !== num(line.debit) ||
        amounts.credit !== num(line.credit)
      ) {
        lineUpdates.push({
          where: { id: line.id },
          data: {
            balance: amounts.balance,
            debit: amounts.debit,
            credit: amounts.credit,
          },
        });
      }
      const amountCurrency = num(line.amountCurrency);
      if (isInvoice) {
        if (TAX_TYPES.has(line.displayType)) {
          totalTaxCurrency += amountCurrency;
          totalCurrency += amountCurrency;
        } else if (UNTAXED_TYPES.has(line.displayType)) {
          totalUntaxedCurrency += amountCurrency;
          totalCurrency += amountCurrency;
        } else if (line.displayType === 'payment_term') {
          totalResidualCurrency += num(line.amountResidualCurrency);
        }
      } else if (amounts.debit !== 0) {
        totalCurrency += amountCurrency;
      }
    }

    const amount = (value: number) => (value === 0 ? 0 : value);
    const data: Record<string, unknown> = {
      amountUntaxed: amount(sign * totalUntaxedCurrency),
      amountTax: amount(sign * totalTaxCurrency),
      amountTotal: amount(sign * totalCurrency),
    };
    if (isInvoice && move.state === 'posted') {
      data.amountResidual = amount(-sign * totalResidualCurrency);
    } else if (!isInvoice) {
      data.amountResidual = 0;
    }
    moveUpdates.push({ where: { id: move.id }, data });
  }
  await lineUpdates.reduce(
    (step, update) =>
      step.then(async () => {
        await lineClient.update(update);
      }),
    Promise.resolve<void>(undefined),
  );
  await moveUpdates.reduce(
    (step, update) =>
      step.then(async () => {
        await moveClient.update(update);
      }),
    Promise.resolve<void>(undefined),
  );
}
