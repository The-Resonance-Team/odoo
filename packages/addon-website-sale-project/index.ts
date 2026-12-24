// Public entry point: pure ports of Odoo 20 website_sale_project.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/website_sale_project.md maps every method to ported, gap or out of scope.

export type {
  WithdrawalTaskComment,
  WithdrawalTaskCommentInput,
  WithdrawalTaskCreationInput,
  WithdrawalTaskValues,
} from './lib/withdrawal-request';
export {
  planWithdrawalTaskComment,
  planWithdrawalTaskCreation,
  WEBSITE_SALE_PROJECT_FORMBUILDER_WHITELIST,
  withdrawalProjectBlacklistedFields,
  withdrawalRequestSignatureFields,
  WITHDRAWAL_PROJECT_BLACKLISTED_FIELDS,
} from './lib/withdrawal-request';

export type { RequestWithdrawalField, RequestWithdrawalFormEditorInfo } from './lib/form-editor';
export {
  addProjectFieldToRequestWithdrawalForm,
  REQUEST_WITHDRAWAL_PROJECT_FIELD,
} from './lib/form-editor';
