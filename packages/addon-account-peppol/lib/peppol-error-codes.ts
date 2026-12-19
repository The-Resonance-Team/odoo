// Error-code message tables of the Odoo 20 account_peppol Peppol proxy.
// Sources:
//   odoo-old/addons/account_peppol/exceptions.py:14-51
//     (STANDARD_EXCEPTION_CODE_MESSAGES_MAP, STANDARD_EXCEPTION_ALLOWED_MESSAGES)
//   odoo-old/addons/account_peppol/exceptions.py:55-99
//     (EBMS_EXCEPTION_CODE_MESSAGES_MAP)
//   odoo-old/addons/account_peppol/tools/peppol_errors.py:8-61
//     (ERROR_MESSAGES)
// The messages keep Odoo's exact English text; the translation of each one is
// the caller's (_lt in Odoo). A template's arity is the number of %s slots.

export interface MessageTemplate {
  readonly text: string;
  readonly arity: number;
}

const t0 = (text: string): MessageTemplate => ({ text, arity: 0 });
const t1 = (text: string): MessageTemplate => ({ text, arity: 1 });

/** STANDARD_EXCEPTION_CODE_MESSAGES_MAP (exceptions.py:14-49). */
export const STANDARD_EXCEPTION_MESSAGES: Readonly<Record<number, MessageTemplate>> = {
  101: t0('Something went wrong with your request'),
  102: t1(
    'Proxy error, please contact Odoo (missing "%s" - please make sure that it was loaded from the configuration panel)',
  ),
  103: t0('The document could not be validated.'),
  104: t1('Could not find an XSD with which to validate the document with identifier "%s".'),
  105: t0('The XML document is not valid according to the XSD Schema.'),
  106: t0('The XML document is not valid according to the schematron.'),
  107: t0('The XML document could not be canonicalized.'),
  201: t0('There was an issue with the Peppol Participant.'),
  202: t0(
    'This user\'s is not a Peppol User. The proxy_type associated must be "peppol". This is required to create a peppol participant.',
  ),
  203: t1(
    'The Service Metadata Publisher associated to this participant is not reachable. url: %s',
  ),
  204: t0(
    'The Peppol Participant service group found on his Service Metadata Provider is invalid.',
  ),
  205: t0('No valid AS4 participant endpoint were found.'),
  206: t0(
    'The Peppol Participant DNS lookup resulted in an URL address that does not belong to this server.',
  ),
  207: t0('The Peppol Participant cannot receive this document type.'),
  208: t0('The Peppol Participant certificate is invalid.'),
  301: t0('No UBL document was provided to the Peppol Outbound Service.'),
  302: t0('The UBL document provided to the Peppol Outbound Service is malformed.'),
  303: t0('The document could not be sent to the Peppol Participant.'),
  304: t0('There was an issue with the Hermes Migration Token Collection Interface (MTCI).'),
  501: t0('There was an error with the incoming message.'),
  502: t0('This user is not registered on our Access Point.'),
  503: t0('Unexpected end of MIME multipart message.'),
  504: t0('Unable to verify the digest value.'),
  505: t0(
    'The encrypted data reference the Security header intended for the "ebms" SOAP actor could not be decrypted by the Security Module.',
  ),
  506: t0('The message does not comply with the AS4 policy.'),
  507: t0('The incoming message could not be decompressed.'),
  701: t0('There was an error with the Peppol Request'),
  702: t0('Your request is still being processed.'),
  703: t0('Your identification has not been approved for this action yet'),
  704: t0('An internal error occurred'),
  705: t0("You don't have enough credit"),
  706: t0('The document could not be found'),
  707: t0(
    'You have reached the limit of documents you can send today. Retry later. Please contact the support if you think you need to increase that limit.',
  ),
  708: t0('You are not authorized to change the contact email.'),
};

/** STANDARD_EXCEPTION_ALLOWED_MESSAGES (exceptions.py:51): show the full IAP error. */
export const STANDARD_EXCEPTION_ALLOWED_MESSAGES: readonly number[] = [105, 106];

/** EBMS_EXCEPTION_CODE_MESSAGES_MAP (exceptions.py:55-99). */
export const EBMS_EXCEPTION_MESSAGES: Readonly<Record<number, MessageTemplate>> = {
  1: t0(
    'Although the message document is well formed and schema valid, some element/attribute contains a value that could not be recognized and therefore could not be used by the MSH.',
  ),
  2: t0(
    'Although the message document is well formed and schema valid, some element/attribute value cannot be processed as expected because the related feature is not supported by the MSH.',
  ),
  3: t0(
    'Although the message document is well formed and schema valid, some element/attribute value is inconsistent either with the content of other element/attribute, or with the processing mode of the MSH, or with the normative requirements of the ebMS specification.',
  ),
  4: t0('Other'),
  5: t0(
    'The MSH is experiencing temporary or permanent failure in trying to open a transport connection with a remote MSH.',
  ),
  6: t0('There is no message available for pulling from this MPC at this moment.'),
  7: t0('The use of MIME is not consistent with the required usage in this specification.'),
  8: t0(
    'Although the message document is well formed and schema valid, the presence or absence of some element/ attribute is not consistent with the capability of the MSH, with respect to supported features.',
  ),
  9: t0(
    'The ebMS header is either not well formed as an XML document, or does not conform to the ebMS packaging rules.',
  ),
  10: t0(
    'The ebMS header or another header (e.g. reliability, security) expected by the MSH is not compatible with the expected content, based on the associated P-Mode.',
  ),
  11: t0(
    'The MSH is unable to resolve an external payload reference (i.e. a Part that is not contained within the ebMS Message, as identified by a PartInfo/href URI).',
  ),
  20: t0(
    'An Intermediary MSH was unable to route an ebMS message and stopped processing the message.',
  ),
  21: t0(
    'An entry in the routing function is matched that assigns the message to an MPC for pulling, but the intermediary MSH is unable to store the message with this MPC',
  ),
  22: t0(
    'An intermediary MSH has assigned the message to an MPC for pulling and has successfully stored it. However the intermediary set a limit on the time it was prepared to wait for the message to be pulled, and that limit has been reached.',
  ),
  23: t0(
    'An MSH has determined that the message is expired and will not attempt to forward or deliver it.',
  ),
  30: t0('The structure of a received bundle is not in accordance with the bundling rules.'),
  31: t0(
    'A message unit in a bundle was not processed because a related message unit in the bundle caused an error.',
  ),
  40: t0('A fragment is received that relates to a group that was previously rejected.'),
  41: t0(
    'A fragment is received but more than one fragment message in a group of fragments specifies a value for this element.',
  ),
  42: t0(
    'A fragment is received but more than one fragment message in a group of fragments specifies a value for this element.',
  ),
  43: t0(
    'A fragment is received but more than one fragment message in a group of fragments specifies a value for this element.',
  ),
  44: t0(
    'A fragment is received but more than one fragment message in a group of fragments specifies a value for this element.',
  ),
  45: t0(
    'A fragment is received but more than one fragment message in a group of fragments specifies a value for a compression element.',
  ),
  46: t0(
    'A fragment is received but a previously received fragment message had the same values for GroupId and FragmentNum',
  ),
  47: t0(
    'The href attribute does not reference a valid MIME data part, MIME parts other than the fragment header and a data part are in the message. are added or the SOAP Body is not empty.',
  ),
  48: t0('An incoming message fragment has a a value greater than the known FragmentCount.'),
  49: t0(
    'A value is set for FragmentCount, but a previously received fragment had a greature value.',
  ),
  50: t1('The size of the data part in a fragment message is greater than %s'),
  51: t1(
    'More time than %s has passed since the first fragment was received but not all other fragments are received.',
  ),
  52: t1(
    'Message properties were present in the fragment SOAP header that were not specified in %s',
  ),
  53: t0(
    'The eb3:Message header copied to the fragment header does not match the eb3:Message header in the reassembled source message.',
  ),
  54: t0('Not enough disk space available to store all (expected) fragments of the group.'),
  55: t0('An error occurred while decompressing the reassembled message.'),
  60: t0(
    'A responding MSH indicates that it applies the alternate MEP binding to the response message.',
  ),
  101: t0(
    'The signature in the Security header intended for the "ebms" SOAP actor, could not be validated by the Security module.',
  ),
  102: t0(
    'The encrypted data reference the Security header intended for the "ebms" SOAP actor could not be decrypted by the Security Module.',
  ),
  103: t0(
    "The processor determined that the message's security methods, parameters, scope or other security policy-level requirements or agreements were not satisfied.",
  ),
  201: t0(
    'Some reliability function as implemented by the Reliability module, is not operational, or the reliability state associated with this message sequence is not valid.',
  ),
  202: t0(
    'Although the message was sent under Guaranteed delivery requirement, the Reliability module could not get assurance that the message was properly delivered, in spite of resending efforts.',
  ),
  301: t0(
    'A Receipt has not been received  for a message that was previously sent by the MSH generating this error.',
  ),
  302: t0(
    'A Receipt has been received  for a message that was previously sent by the MSH generating this error, but the content does not match the message content (e.g. some part has not been acknowledged, or the digest associated does not match the signature digest, for NRR).',
  ),
  303: t0('An error occurred during the decompression.'),
};

/** ERROR_MESSAGES (tools/peppol_errors.py:8-61), dynamic P0105 excluded. */
export const PEPPOL_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  'BR-47':
    'Missing VAT category code. Action Required: Install the module account_edi_ubl_cii_tax_extension.',
  'BR-O-02':
    'If you are not subject to VAT, you should not have a VAT number on your company/contacts and your clients should not have one either.',
  'BR-O-05':
    "Invoice lines using Tax Category 'O' cannot use a percentage-based tax. Please update the tax type in Advanced Options.",
  'BR-CO-04':
    'Missing Invoiced Item VAT category code. Action Required: Install the module account_edi_ubl_cii_tax_extension.',
  'PEPPOL-EN16931-R010':
    'The Peppol endpoint is missing in the XML file. Action Required: Update the account and account_edi_ubl_cii modules to resolve this.',
  'PEPPOL-EN16931-P0107':
    "The Tax Category must be 'AE' when using Exemption Reason code 'VATEX-EU-AE'. You can change this in the Advanced Options of the tax configuration.",
  'BR-S-05':
    "A 0% tax cannot use Tax Category 'S' (Standard). Please update the Tax Category in the Advanced Options of the tax configuration.",
  'BR-CL-22':
    'The exemption reason code is invalid. Action Required: Install the module account_edi_ubl_cii_tax_extension.',
  'BR-11':
    "Missing Buyer Country. Please add the Country Code to the client's contact information.",
  'BR-AE-05':
    "Invoice lines with Tax Category 'Reverse charge' must have a tax rate of 0. You can change this in the Advanced Options of the tax configuration.",
  'BR-AE-10':
    "Missing Reverse Charge details. Please set the Exemption Reason to 'Reverse charge' in the Advanced Options of the tax configuration.",
  'BR-E-05':
    "Invoice lines with Tax Category 'Exempt from VAT' must have a tax rate of 0. You can change this in the Advanced Options of the tax configuration.",
  kyc_error:
    'Cannot initiate KYC for the selected scheme (unsupported, deprecated, or removed). Please select a different scheme.',
};
