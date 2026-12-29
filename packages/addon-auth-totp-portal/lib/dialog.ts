// Pure ports of the dialog constants.
// Source: odoo-old/addons/auth_totp_portal/static/src/components/totp_confirmation_dialog.js
//   setup / listeners :13-36
// and the dialog options in static/src/interactions/totp_enable.js:151-155.
// The Owl component, the popover, the clipboard call and the DOM listeners
// stay with the browser.

/** Elements the dialog listens on (totp_confirmation_dialog.js:20-35). */
export const TOTP_CONFIRMATION_DIALOG_SELECTORS = {
  secret: "span[name='secret']",
  clipboardButtonWide: '.d-none.d-md-block .o_clipboard_button',
  clipboardButtonNarrow: '.d-block.d-md-none .o_clipboard_button',
} as const;

/** Values used by the dialog and its caller (:15, :22-23, totp_enable.js:154-155). */
export const TOTP_CONFIRMATION_DIALOG_DEFAULTS = {
  tooltipPosition: 'bottom',
  copiedLabel: 'Copied!',
  tooltipCloseDelayMs: 800,
  confirmLabel: 'Activate',
  size: 'md',
} as const;
