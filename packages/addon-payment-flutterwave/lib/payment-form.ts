import { PROVIDER_CODE } from './const';

export interface TokenFlowProcessingValues {
  readonly redirect_form_html?: string;
}

// payment_form.js:18-24: in the token flow, Flutterwave redirects to the
// authorization URL when the processing values carry a redirect form.
export function shouldForceRedirectForTokenFlow(
  providerCode: string,
  processingValues: TokenFlowProcessingValues,
): boolean {
  return providerCode === PROVIDER_CODE && Boolean(processingValues.redirect_form_html);
}
