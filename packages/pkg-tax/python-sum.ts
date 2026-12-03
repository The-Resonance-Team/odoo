/**
 * CPython 3.12+ `sum()` of floats, bit for bit. A separate entry point so its tests go through the
 * package interface; pkg-tax uses it wherever the ported Odoo code calls `sum()`.
 */
export { pythonSum } from './lib/python-sum';
