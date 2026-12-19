// Pure port of the Odoo 20 account_peppol company information check on Peppol.
// Source: odoo-old/addons/account_peppol/models/res_company.py:298-336
//   (_get_company_info_on_peppol). The participant lookup and the SMP HTTP
// fetch are the caller's; this decides the resulting values and message.

export interface CompanyInfoOnPeppol {
  readonly isOnPeppol: boolean;
  readonly externalProvider: string | null;
  readonly errorMsg: string;
}

/**
 * _get_company_info_on_peppol (res_company.py:298-336) message part: when the
 * participant already exists, explain it and name the external provider
 * unless it is Odoo. The two translated fragments are concatenated exactly as
 * in Odoo (no space between them).
 */
export function buildCompanyInfoOnPeppol(input: {
  readonly isOnPeppol: boolean;
  readonly externalProvider?: string | null;
}): CompanyInfoOnPeppol {
  let errorMsg = '';
  if (input.isOnPeppol) {
    errorMsg =
      'A participant with these details has already been registered on the network. ' +
      'If you have previously registered to a Peppol service, please deregister.';
    if (input.externalProvider && !input.externalProvider.includes('Odoo')) {
      errorMsg += `The Peppol service that is used is ${input.externalProvider}.`;
    }
  }
  return {
    isOnPeppol: input.isOnPeppol,
    externalProvider: input.externalProvider ?? null,
    errorMsg,
  };
}
