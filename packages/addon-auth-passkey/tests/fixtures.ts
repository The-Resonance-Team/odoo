// WebAuthn values transcribed from Odoo 20's auth_passkey tests.
// Source: addons/auth_passkey/tests/test_passkey_demo.py (pinned 67611077d3ee),
// setUpClass: the hard-coded passkeys, challenges and responses.

export const LOCALHOST_URL = 'http://localhost:8069';
export const KEEPASSXC_URL = 'https://localhost:8888';

export interface PasskeyFixture {
  readonly credentialIdentifier: string;
  readonly publicKey: string;
  readonly host: string;
  readonly supportsSignCount?: boolean;
  readonly auth: { readonly challenge: string; readonly response: Record<string, unknown> };
}

export interface RegistrationFixture {
  readonly challenge: string;
  readonly response: Record<string, unknown>;
}

/** 'test-yubikey' (cross-platform USB/NFC key). */
export const YUBIKEY: PasskeyFixture & { readonly registration: RegistrationFixture } = {
  credentialIdentifier: 'L2p6jvcWuCMTRmkZHKqqvQbz0Dhk3JbJOx1F8ci99nSNjlfx3Z7nkigMdUACLggB',
  publicKey:
    'pQECAyYgASFYIC9qeo73FrgjE0ZpGRwxLIG50L4kNlhj2DIyqSc_YiRSIlgg2q6bL2-IoJ6j_GkVTdfPKyx8RF5e8wzX9-Zk37AykM8=',
  host: LOCALHOST_URL,
  registration: {
    challenge:
      'Uoa6M5jEP7I3ToyK9QA0vf8IcsezfeJk0rgs1pLUWrMgF9vd0-7Dv5iV3xW7r70-YqkweRXhACmDPmhHKtAIeQ',
    response: {
      id: 'L2p6jvcWuCMTRmkZHKqqvQbz0Dhk3JbJOx1F8ci99nSNjlfx3Z7nkigMdUACLggB',
      rawId: 'L2p6jvcWuCMTRmkZHKqqvQbz0Dhk3JbJOx1F8ci99nSNjlfx3Z7nkigMdUACLggB',
      response: {
        attestationObject:
          'o2NmbXRkbm9uZWdhdHRTdG10oGhhdXRoRGF0YVjCSZYN5YgOjGh0NBcPZHZgW4_krrmihjLHmVzzuoMdl2PFAAAAAgAAAAAAAAAAAAAAAAAAAAAAMC9qeo73FrgjE0ZpGRyqqr0G89A4ZNyWyTsdRfHIvfZ0jY5X8d2e55IoDHVAAi4IAaUBAgMmIAEhWCAvanqO9xa4IxNGaRkcMSyBudC-JDZYY9gyMqknP2IkUiJYINqumy9viKCeo_xpFU3XzyssfEReXvMM1_fmZN-wMpDPoWtjcmVkUHJvdGVjdAI',
        clientDataJSON:
          'eyJ0eXBlIjoid2ViYXV0aG4uY3JlYXRlIiwiY2hhbGxlbmdlIjoiVW9hNk01akVQN0kzVG95SzlRQTB2ZjhJY3NlemZlSmswcmdzMXBMVVdyTWdGOXZkMC03RHY1aVYzeFc3cjcwLVlxa3dlUlhoQUNtRFBtaEhLdEFJZVEiLCJvcmlnaW4iOiJodHRwOi8vbG9jYWxob3N0OjgwNjkiLCJjcm9zc09yaWdpbiI6ZmFsc2V9',
        transports: ['nfc', 'usb'],
        publicKeyAlgorithm: -7,
        publicKey:
          'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEL2p6jvcWuCMTRmkZHDEsgbnQviQ2WGPYMjKpJz9iJFLarpsvb4ignqP8aRVN188rLHxEXl7zDNf35mTfsDKQzw',
        authenticatorData:
          'SZYN5YgOjGh0NBcPZHZgW4_krrmihjLHmVzzuoMdl2PFAAAAAgAAAAAAAAAAAAAAAAAAAAAAMC9qeo73FrgjE0ZpGRyqqr0G89A4ZNyWyTsdRfHIvfZ0jY5X8d2e55IoDHVAAi4IAaUBAgMmIAEhWCAvanqO9xa4IxNGaRkcMSyBudC-JDZYY9gyMqknP2IkUiJYINqumy9viKCeo_xpFU3XzyssfEReXvMM1_fmZN-wMpDPoWtjcmVkUHJvdGVjdAI',
      },
      type: 'public-key',
      clientExtensionResults: {},
      authenticatorAttachment: 'cross-platform',
    },
  },
  auth: {
    challenge:
      'DKrw5IeFiL0w_y5oB0RATPrqG1eFOC2P7yEiXCstBRuZYbSBBkAWfhAIInkMqWjYIN8vbKn7J3PMX_ThznHpqg',
    response: {
      id: 'L2p6jvcWuCMTRmkZHKqqvQbz0Dhk3JbJOx1F8ci99nSNjlfx3Z7nkigMdUACLggB',
      rawId: 'L2p6jvcWuCMTRmkZHKqqvQbz0Dhk3JbJOx1F8ci99nSNjlfx3Z7nkigMdUACLggB',
      response: {
        authenticatorData: 'SZYN5YgOjGh0NBcPZHZgW4_krrmihjLHmVzzuoMdl2MFAAAAAw',
        clientDataJSON:
          'eyJ0eXBlIjoid2ViYXV0aG4uZ2V0IiwiY2hhbGxlbmdlIjoiREtydzVJZUZpTDB3X3k1b0IwUkFUUHJxRzFlRk9DMlA3eUVpWENzdEJSdVpZYlNCQmtBV2ZoQUlJbmtNcVdqWUlOOHZiS243SjNQTVhfVGh6bkhwcWciLCJvcmlnaW4iOiJodHRwOi8vbG9jYWxob3N0OjgwNjkiLCJjcm9zc09yaWdpbiI6ZmFsc2V9',
        signature:
          'MEUCIQD5iaPp48QMS3amx4PS89kv_EBAo3bBkaWnLzWlSgFSXgIgLWKEv9xR_ZwVXZbw2zx459RKbrQuAcd-UqD4gJw1lWY',
        userHandle: 'Mg',
      },
      type: 'public-key',
      clientExtensionResults: {},
      authenticatorAttachment: 'cross-platform',
    },
  },
};

/** 'test-keepassxc': its authenticator does not support sign counts. */
export const KEEPASSXC: PasskeyFixture = {
  credentialIdentifier: 'y6aJVJsvvSSkbwTeGZ1FbQP_jCDho7EBPwZq-3lAjQ0',
  publicKey:
    'pQECAyYgASFYICjw-NoCHMkYYbRo8Q4SgJ4tZc8BSEmuEI0XmA6hUqR_IlggjtuBgyhwnr7PqABF2o8vCniMVa7_mTG6_l9Pc4eI4mo=',
  host: KEEPASSXC_URL,
  supportsSignCount: false,
  auth: {
    challenge:
      'LNpV0dPIMtmpSwGenIH_h1VycQuAgFgQRJ9TPKBoNayScNAErS-rsnaU19n7_AaXzeiYRg3nGI3yuH0ai6UPXA',
    response: {
      id: 'y6aJVJsvvSSkbwTeGZ1FbQP_jCDho7EBPwZq-3lAjQ0',
      rawId: 'y6aJVJsvvSSkbwTeGZ1FbQP_jCDho7EBPwZq-3lAjQ0',
      response: {
        authenticatorData: 'SZYN5YgOjGh0NBcPZHZgW4_krrmihjLHmVzzuoMdl2MFAAAAAA',
        clientDataJSON:
          'eyJjaGFsbGVuZ2UiOiJMTnBWMGRQSU10bXBTd0dlbklIX2gxVnljUXVBZ0ZnUVJKOVRQS0JvTmF5U2NOQUVyUy1yc25hVTE5bjdfQWFYemVpWVJnM25HSTN5dUgwYWk2VVBYQSIsImNyb3NzT3JpZ2luIjpmYWxzZSwib3JpZ2luIjoiaHR0cHM6Ly9sb2NhbGhvc3Q6ODg4OCIsInR5cGUiOiJ3ZWJhdXRobi5nZXQifQ',
        signature:
          'MEYCIQCqkh2NBQQao5uDTaBKyNhiEpnk4jgbH-PjdLAul9-d0gIhAMObtNTbaEMUILdNgCT01BKNN4NHRzkzsGaDN2Ozu0WX',
        userHandle: 'Ng',
      },
      type: 'public-key',
      clientExtensionResults: {},
      authenticatorAttachment: 'platform',
    },
  },
};

/** 'test-user-verification': the authenticator data lacks the UV flag. */
export const USER_VERIFICATION: PasskeyFixture = {
  credentialIdentifier: '723TCjL_RdQHFk3Ysp-HUymcWoazFi3ZdfZ1bIn6MYC5bAXvI6B-j8G-UA1taMO0',
  publicKey:
    'pQECAyYgASFYIO9t0woy_0XUBxZN2LKpzFmzmauPpdgt7B1EnoVXHL56IlggUJWIu-UCOAFOCAMUXDXb36pJ49aWNI9Z7njiLQt7amw=',
  host: LOCALHOST_URL,
  auth: {
    challenge: 'MTIzNDU',
    response: {
      id: '723TCjL_RdQHFk3Ysp-HUymcWoazFi3ZdfZ1bIn6MYC5bAXvI6B-j8G-UA1taMO0',
      rawId: '723TCjL_RdQHFk3Ysp-HUymcWoazFi3ZdfZ1bIn6MYC5bAXvI6B-j8G-UA1taMO0',
      response: {
        authenticatorData: 'SZYN5YgOjGh0NBcPZHZgW4_krrmihjLHmVzzuoMdl2MBAAAADg',
        clientDataJSON:
          'eyJ0eXBlIjoid2ViYXV0aG4uZ2V0IiwiY2hhbGxlbmdlIjoiTVRJek5EVSIsIm9yaWdpbiI6Imh0dHA6Ly9sb2NhbGhvc3Q6ODA2OSIsImNyb3NzT3JpZ2luIjpmYWxzZX0',
        signature:
          'MEQCIFYAdM82D9otAfX2s6WY4CyH8i733Km-3TZSYcfwDmbqAiB6OXGuoaMgX13v6LWCIdkCRY9ZTYhNzhXFTs1Wp7-zkQ',
        userHandle: 'Mg',
      },
      type: 'public-key',
      clientExtensionResults: {},
      authenticatorAttachment: 'cross-platform',
    },
  },
};

/** The UV-enabled replay of the same credential (authenticator data and signature replaced). */
export const USER_VERIFICATION_WITH_UV = {
  authenticatorData: 'SZYN5YgOjGh0NBcPZHZgW4_krrmihjLHmVzzuoMdl2MFAAAAFQ',
  signature:
    'MEQCIAdcWwNtQVrklYo70p5eHjVdSkA4Pgk6hbCCT6O8-V0BAiBBVKgroyNNOqN5xwO6Rr4yJV61J1TGWoOyUsoUftjypw',
};

/** 'test-android': the origin is the Android APK key hash. */
export const ANDROID: PasskeyFixture = {
  credentialIdentifier: 't_i1_F91Wg-FpFzae96DZ7wziguF_cLR4CAW96C8YeY',
  publicKey:
    'pQECAyYgASFYIMJQcfCY2QEb2WlZdY4I5xiC5qWmuo0zkxIrf4vYLPBHIlggsq2k9b53CRzIk0u3FMTCKid8fDVF0_KXZ7qa7eOZdo0',
  host: LOCALHOST_URL,
  supportsSignCount: false,
  auth: {
    challenge:
      'ocotP-82vkwm--GGtcdO7X0rtelYvW2RgTlwlQDWeerAhj38erGico6ChaXWrgpX-kR1r-DBmf_7EK6VgSk-Jg',
    response: {
      id: 't_i1_F91Wg-FpFzae96DZ7wziguF_cLR4CAW96C8YeY',
      rawId: 't_i1_F91Wg-FpFzae96DZ7wziguF_cLR4CAW96C8YeY',
      response: {
        authenticatorData: 'SZYN5YgOjGh0NBcPZHZgW4_krrmihjLHmVzzuoMdl2MFAAAAAA',
        clientDataJSON:
          'eyJ0eXBlIjoid2ViYXV0aG4uZ2V0IiwiY2hhbGxlbmdlIjoib2NvdFAtODJ2a3dtLS1HR3RjZE83WDBydGVsWXZXMlJnVGx3bFFEV2VlckFoajM4ZXJHaWNvNkNoYVhXcmdwWC1rUjFyLURCbWZfN0VLNlZnU2stSmciLCJvcmlnaW4iOiJhbmRyb2lkOmFway1rZXktaGFzaDoxbk1nQXNvdEFjbjlfSlJ6V3RCenp5dzJFQ2tmU19kZGtjSWRON0lZNkpFIiwiY3Jvc3NPcmlnaW4iOmZhbHNlLCJhbmRyb2lkUGFja2FnZU5hbWUiOiJhbmRyb2lkOmFway1rZXktaGFzaDoxbk1nQXNvdEFjbjlfSlJ6V3RCenp5dzJFQ2tmU19kZGtjSWRON0lZNkpFIn0',
        signature:
          'MEUCIGG5zk-BGwbCropY-HOy-1EE7u3ZvQmvD3oBGZjCB5tOAiEA00krBZFIJSjIN8DOHgIwRTPur0b5xTBtzAEG2Fr0kJM',
        userHandle: 'Mg',
      },
      type: 'public-key',
      clientExtensionResults: {},
      authenticatorAttachment: 'platform',
    },
  },
};

/** The Android origin from the fixture's clientDataJSON. */
export const ANDROID_ORIGIN = 'android:apk-key-hash:1nMgAsotAcn9_JRzWtBzzyw2ECkfS_ddkcIdN7IY6JE';
