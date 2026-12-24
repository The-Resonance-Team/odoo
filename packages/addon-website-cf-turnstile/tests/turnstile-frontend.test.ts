import { describe, expect, test } from 'bun:test';

import {
  TURNSTILE_CAPTCHA_SELECTOR,
  TURNSTILE_CLEANUP_SELECTORS,
  TURNSTILE_DISABLED_CLASSES,
  TURNSTILE_ERROR_DIALOG_TITLE,
  TURNSTILE_FORM_SEND_SELECTOR,
  TURNSTILE_GENERIC_ACTION,
  TURNSTILE_RESPONSE_FIELD_NAME,
  TURNSTILE_SCRIPT_URL,
  TURNSTILE_SUBMIT_BUTTON_SELECTOR,
  TURNSTILE_VALIDATION_INPUT,
  TURNSTILE_VALIDATION_SUCCESS,
  TURNSTILE_WEBSITE_FORM_ACTION,
  isTurnstileError,
  shouldDisableTurnstileSubmit,
  shouldInsertTurnstileCaptcha,
  shouldInsertTurnstileInWebsiteForm,
  shouldRenderTurnstile,
  turnstileAppearance,
  turnstileCallbackNames,
  turnstileCaptchaAction,
  turnstileContainerAttributes,
  turnstileErrorTraceback,
  turnstileRemoteScript,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_cf_turnstile/static/src/interactions/
//   turnstile.js, turnstile_captcha.js, form.js, error_handler.js and
//   turnstile.xml.
// Odoo tests: static/tests/interactions/form.test.js and
//   static/tests/interactions/turnstile_captcha.test.js (Hoot DOM tests; only
//   their pure expectations are ported, the DOM harness is not).

describe('turnstileAppearance', () => {
  test('cf=show makes the widget always visible', () => {
    expect(turnstileAppearance('?cf=show')).toBe('always');
    expect(turnstileAppearance('cf=show')).toBe('always');
  });

  test('anything else is interaction-only', () => {
    expect(turnstileAppearance('')).toBe('interaction-only');
    expect(turnstileAppearance('?cf=hide')).toBe('interaction-only');
    expect(turnstileAppearance('?other=show')).toBe('interaction-only');
  });
});

describe('turnstileContainerAttributes', () => {
  test('defaults mirror the QWeb expressions', () => {
    expect(turnstileContainerAttributes({ action: 'generic' })).toEqual({
      class: 's_turnstile s_turnstile_container cf-turnstile',
      'data-action': 'generic',
      'data-appearance': 'interaction-only',
      'data-before-interactive-callback': '() => {}',
      'data-callback': '() => {}',
      'data-error-callback': '() => {}',
      'data-response-field-name': 'turnstile_captcha',
    });
  });

  test('given values win and the extra attributes are rendered', () => {
    expect(
      turnstileContainerAttributes({
        action: 'website_form',
        additionalClasses: 'my-class',
        appearance: 'always',
        beforeInteractiveGlobalCallback: 'becomeVisible',
        errorGlobalCallback: 'throwTurnstileErrorCode',
        executeGlobalCallback: 'success',
        sitekey: 'site-key',
        style: 'display: none;',
      }),
    ).toEqual({
      class: 's_turnstile s_turnstile_container cf-turnstile my-class',
      'data-action': 'website_form',
      'data-appearance': 'always',
      'data-before-interactive-callback': 'becomeVisible',
      'data-callback': 'success',
      'data-error-callback': 'throwTurnstileErrorCode',
      'data-response-field-name': 'turnstile_captcha',
      'data-sitekey': 'site-key',
      style: 'display: none;',
    });
  });

  test('an empty appearance falls back, an empty site key is rendered', () => {
    const attributes = turnstileContainerAttributes({ action: 'a', appearance: '', sitekey: '' });
    expect(attributes['data-appearance']).toBe('interaction-only');
    expect(attributes['data-sitekey']).toBe('');
  });
});

describe('turnstileRemoteScript', () => {
  test('api.js is loaded when the library has not rendered yet', () => {
    expect(turnstileRemoteScript(false)).toEqual({
      id: 's_turnstile_remote_script',
      class: 's_turnstile',
      src: TURNSTILE_SCRIPT_URL,
    });
  });

  test('the src is empty once the library rendered', () => {
    expect(turnstileRemoteScript(true).src).toBe('');
  });

  test('the Odoo form test expectation: the inserted script is a script.s_turnstile', () => {
    // form.test.js: one `form script.s_turnstile` after start, none after stop.
    expect(turnstileRemoteScript(false).class).toBe('s_turnstile');
    expect(TURNSTILE_CLEANUP_SELECTORS.turnstileElements).toBe('.s_turnstile');
  });
});

describe('shouldDisableTurnstileSubmit', () => {
  test('an untouched button is disabled', () => {
    expect(shouldDisableTurnstileSubmit([])).toBe(true);
    expect(shouldDisableTurnstileSubmit(['btn', 'btn-primary'])).toBe(true);
  });

  test('an already disabled button is not touched again', () => {
    expect(shouldDisableTurnstileSubmit(['disabled'])).toBe(false);
  });

  test('a no_auto_disable button is never disabled', () => {
    expect(shouldDisableTurnstileSubmit(['no_auto_disable'])).toBe(false);
    expect(shouldDisableTurnstileSubmit(['disabled', 'no_auto_disable'])).toBe(false);
  });

  test('the added classes are disabled and cf_form_disabled', () => {
    expect(TURNSTILE_DISABLED_CLASSES).toEqual(['disabled', 'cf_form_disabled']);
    expect(TURNSTILE_CLEANUP_SELECTORS.submitButtons).toBe('.cf_form_disabled');
  });
});

describe('shouldInsertTurnstileCaptcha', () => {
  test('a form without a widget and with a site key gets one', () => {
    expect(shouldInsertTurnstileCaptcha({ hasTurnstileElement: false, siteKey: 'test' })).toBe(
      true,
    );
  });

  test('an existing widget or no site key inserts nothing', () => {
    expect(shouldInsertTurnstileCaptcha({ hasTurnstileElement: true, siteKey: 'test' })).toBe(
      false,
    );
    expect(shouldInsertTurnstileCaptcha({ hasTurnstileElement: false, siteKey: '' })).toBe(false);
    expect(shouldInsertTurnstileCaptcha({ hasTurnstileElement: false })).toBe(false);
  });

  test('the Odoo captcha test expectation: a data-captcha form with a site key', () => {
    // turnstile_captcha.test.js uses session.turnstile_site_key = "test" and
    // data-captcha="test": one `form script.s_turnstile` after start, none after stop.
    expect(TURNSTILE_CAPTCHA_SELECTOR).toBe('form[data-captcha]');
    expect(turnstileCaptchaAction('test')).toBe('test');
    expect(shouldInsertTurnstileCaptcha({ hasTurnstileElement: false, siteKey: 'test' })).toBe(
      true,
    );
  });
});

describe('turnstileCaptchaAction', () => {
  test('the data-captcha value is the action', () => {
    expect(turnstileCaptchaAction('test')).toBe('test');
  });

  test('a missing or empty value falls back to generic', () => {
    expect(turnstileCaptchaAction('')).toBe(TURNSTILE_GENERIC_ACTION);
    expect(turnstileCaptchaAction(null)).toBe('generic');
    expect(turnstileCaptchaAction(undefined)).toBe('generic');
  });
});

describe('shouldInsertTurnstileInWebsiteForm', () => {
  const base = { hasNoRecaptchaClass: false, hasTurnstileElement: false, siteKey: 'test' };

  test('a form with a site key gets one', () => {
    expect(shouldInsertTurnstileInWebsiteForm(base)).toBe(true);
  });

  test('the no-recaptcha opt-out wins', () => {
    expect(shouldInsertTurnstileInWebsiteForm({ ...base, hasNoRecaptchaClass: true })).toBe(false);
  });

  test('an existing widget or no site key inserts nothing', () => {
    expect(shouldInsertTurnstileInWebsiteForm({ ...base, hasTurnstileElement: true })).toBe(false);
    expect(shouldInsertTurnstileInWebsiteForm({ ...base, siteKey: '' })).toBe(false);
  });

  test('the website form constants are the Odoo selectors and action', () => {
    expect(TURNSTILE_WEBSITE_FORM_ACTION).toBe('website_form');
    expect(TURNSTILE_FORM_SEND_SELECTOR).toBe('.s_website_form_send, .o_website_form_send');
  });
});

describe('shouldRenderTurnstile', () => {
  test('renders with the library, a container and no iframe', () => {
    expect(
      shouldRenderTurnstile({ hasTurnstileRender: true, hasContainer: true, hasIframe: false }),
    ).toBe(true);
  });

  test('each missing condition prevents the render', () => {
    expect(
      shouldRenderTurnstile({ hasTurnstileRender: false, hasContainer: true, hasIframe: false }),
    ).toBe(false);
    expect(
      shouldRenderTurnstile({ hasTurnstileRender: true, hasContainer: false, hasIframe: false }),
    ).toBe(false);
    expect(
      shouldRenderTurnstile({ hasTurnstileRender: true, hasContainer: true, hasIframe: true }),
    ).toBe(false);
  });
});

describe('turnstile error handler', () => {
  test('the guard matches the Turnstile Error message', () => {
    expect(isTurnstileError('Turnstile Error')).toBe(true);
    expect(isTurnstileError('Uncaught Turnstile Error: 110200')).toBe(true);
    expect(isTurnstileError('Something else')).toBe(false);
  });

  test('the dialog title is the Odoo msgid', () => {
    expect(TURNSTILE_ERROR_DIALOG_TITLE).toBe('Cloudflare Turnstile Error');
  });

  test('the traceback interpolates the error code', () => {
    expect(turnstileErrorTraceback('110200')).toBe(
      'There was an error with Cloudflare Turnstile, the captcha system.\n' +
        'Please make sure your credentials for this service are properly set up.\n' +
        'The error code is: 110200.\n' +
        'You can find more information about this error code here: https://developers.cloudflare.com/turnstile/reference/errors.',
    );
  });
});

describe('turnstile widget values', () => {
  test('callback names are unique per widget id', () => {
    expect(turnstileCallbackNames('turnstile_1')).toEqual({
      success: 'turnstileSuccess_turnstile_1',
      becomeVisible: 'turnstileBecomeVisible_turnstile_1',
    });
    expect(turnstileCallbackNames('turnstile_2').success).not.toBe(
      turnstileCallbackNames('turnstile_1').success,
    );
  });

  test('the validation input starts required and is unlocked on success', () => {
    expect(TURNSTILE_VALIDATION_INPUT).toEqual({
      className: 'turnstile_captcha_valid',
      style: 'display: none;',
      required: true,
    });
    expect(TURNSTILE_VALIDATION_SUCCESS).toEqual({ value: 'done', required: false });
  });

  test('the selector and response field constants are the Odoo values', () => {
    expect(TURNSTILE_SUBMIT_BUTTON_SELECTOR).toBe('button[type="submit"]');
    expect(TURNSTILE_RESPONSE_FIELD_NAME).toBe('turnstile_captcha');
  });
});
