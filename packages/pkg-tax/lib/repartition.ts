// The tax repartition step of `compute_all` for a tax without repartition data
// (odoo-old/addons/account/models/account_tax.py).

import { floatIsZero, floatRound } from '@odoo/pkg-currency/float-round';

import { pythonSum } from './python-sum';

// Python `round(x)` for a float: the nearest integer, ties to even.
function pyRound(value: number): number {
  const floor = Math.floor(value);
  const fraction = value - floor;
  if (fraction !== 0.5) return fraction < 0.5 ? floor : floor + 1;
  return floor % 2 === 0 ? floor : floor + 1;
}

// `_add_accounting_data_to_base_line_tax_details` (account_tax.py:2470-2515) for the one tax
// repartition line of factor 1.0 that every tax without repartition data has: the amount is rounded
// again with `currency.round`, then `_distribute_delta_amount_smoothly` (:1873-1938) adds back the
// delta rounded to the currency's decimal places. `float_round` is not idempotent for large amounts,
// so the delta is not always zero. Several lines and reverse charge are #70.
export function repartitionAmount(rawAmount: number, precisionRounding: number): number {
  const lineAmount = floatRound(rawAmount * 1.0 * 1.0, { precisionRounding });
  const deltaAmount = rawAmount - (0.0 + lineAmount);
  // `res.currency.decimal_places` (res_currency.py:243-247).
  const precisionDigits =
    precisionRounding > 0 && precisionRounding < 1
      ? Math.ceil(Math.log10(1 / precisionRounding))
      : 0;
  let distributed = 0.0;
  if (!floatIsZero(deltaAmount, { precisionDigits })) {
    const deltaRounding = 10 ** -precisionDigits;
    const sign = deltaAmount < 0.0 ? -1 : 1;
    // One target factor, `abs(line amount)`: normalized to 1.0, or 1 / 1 when it is 0.
    const factor = Math.abs(lineAmount);
    const sumOfFactors = pythonSum([factor]);
    const normalized = factor ? factor / factor : 1 / 1;
    const plusDeltaFactor = sumOfFactors ? factor / sumOfFactors : 0.0;
    const nbOfErrors = pyRound(Math.abs((deltaAmount * plusDeltaFactor) / deltaRounding));
    let remainingErrors = nbOfErrors;
    if (remainingErrors) {
      const nbOfAmountToDistribute = Math.min(
        pyRound(1 * normalized * nbOfErrors),
        remainingErrors,
      );
      remainingErrors -= nbOfAmountToDistribute;
      distributed += 1 * sign * nbOfAmountToDistribute * deltaRounding;
    }
    for (let i = 0; i < remainingErrors; i += 1) distributed += 1 * sign * deltaRounding;
    // The negative-factor pass distributes nothing: there is no negative factor.
  }
  // `tax_rep_data[...] += amount_to_distribute`; with no delta this adds 0.0, turning -0 into +0.
  return lineAmount + distributed;
}
