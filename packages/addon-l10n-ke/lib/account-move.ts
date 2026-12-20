/**
 * Visibility of the Kenyan withholding-certificate fields on account.move.
 * Source: addons/l10n_ke/views/account_move_views.xml:9.
 */
export interface KeWhCertificateContext {
  readonly countryCode: string | null;
  readonly moveType: string;
  readonly paymentState: string;
}

/**
 * The certificate block is shown when the company country is Kenya, the move
 * is a customer invoice and it is paid; the Odoo view hides it otherwise with
 * `country_code != 'KE' or move_type != 'out_invoice' or payment_state != 'paid'`.
 */
export function keShowWhCertificateFields(context: KeWhCertificateContext): boolean {
  return (
    context.countryCode === 'KE' &&
    context.moveType === 'out_invoice' &&
    context.paymentState === 'paid'
  );
}
