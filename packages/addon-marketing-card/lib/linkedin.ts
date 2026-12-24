// Pure ports of the LinkedIn sharing helpers.
// Sources: odoo-old/addons/marketing_card/utils/linkedin_api.py
//          odoo-old/addons/marketing_card/controllers/marketing_card_linkedin.py
//          odoo-old/addons/marketing_card/static/src/interactions/linkedin_message_editor.js
// HTTP requests, the IAP branch, rendering and the user info call stay in the caller.

export const LINKEDIN_API_ENDPOINT = 'https://api.linkedin.com/v2';
export const LINKEDIN_OAUTH_ENDPOINT = 'https://www.linkedin.com/oauth/v2';
export const LINKEDIN_SHARE_CALLBACK_PATH = '/cards/share/linkedin/callback';
export const LINKEDIN_SHARE_SCOPES = 'w_member_social openid profile';

/** At most 100MB of image (linkedin_api.py:116-117). */
export const LINKEDIN_IMAGE_MAX_BYTES = 100_000_000;

/** Odoo's English message, typo included (linkedin_api.py:32-37). */
export const LINKEDIN_MISSING_TOKEN_MESSAGE = 'You must be authentified with LinkedIn to do this.';

/** The composer interaction (linkedin_message_editor.js:7-15). */
export const LINKEDIN_COMPOSER_SELECTOR = 'form.o_card_campaign_linkedin_share_composer_form';
export const LINKEDIN_TEXTAREA_SELECTOR = "textarea[name='text']";
export const LINKEDIN_TEXTAREA_MIN_HEIGHT = 128;

/** `_get_headers` (linkedin_api.py:32-37); null means the caller raises. */
export function linkedinHeaders(accessToken: string | false): { Authorization: string } | null {
  if (!accessToken) {
    return null;
  }
  return { Authorization: `Bearer ${accessToken}` };
}

export interface LinkedinAuthorizationInput {
  readonly clientId: string;
  readonly redirectUri: string;
  readonly state: string;
  readonly scope: string;
}

/** `get_authorization_url` own-account branch (linkedin_api.py:39-58). */
export function buildLinkedinAuthorizationUrl(input: LinkedinAuthorizationInput): string {
  const params = new URLSearchParams({
    client_id: input.clientId,
    redirect_uri: input.redirectUri,
    response_type: 'code',
    state: input.state,
    scope: input.scope,
  });
  return `${LINKEDIN_OAUTH_ENDPOINT}/authorization?${params.toString()}`;
}

export interface LinkedinAccessTokenInput {
  readonly code: string;
  readonly redirectUri: string;
  readonly clientId: string;
  readonly clientSecret: string;
}

/** `fetch_access_token` form parameters (linkedin_api.py:70-98). */
export function buildLinkedinAccessTokenParams(
  input: LinkedinAccessTokenInput,
): Record<string, string> {
  return {
    grant_type: 'authorization_code',
    code: input.code,
    redirect_uri: input.redirectUri,
    client_id: input.clientId,
    client_secret: input.clientSecret,
  };
}

export const LINKEDIN_UPLOAD_RECIPE = 'urn:li:digitalmediaRecipe:feedshare-image';
export const LINKEDIN_UPLOAD_RELATIONSHIP = 'urn:li:userGeneratedContent';

/** `upload_image` registration payload (linkedin_api.py:110-130). */
export function buildLinkedinUploadRegistrationPayload(ownerId: string) {
  return {
    registerUploadRequest: {
      recipes: [LINKEDIN_UPLOAD_RECIPE],
      owner: `urn:li:person:${ownerId}`,
      serviceRelationships: [
        {
          relationshipType: 'OWNER',
          identifier: LINKEDIN_UPLOAD_RELATIONSHIP,
        },
      ],
    },
  };
}

export const LINKEDIN_UPLOAD_MECHANISM =
  'com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest';

export interface LinkedinUploadRegistration {
  readonly value: {
    readonly uploadMechanism: {
      readonly 'com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest': {
        readonly uploadUrl: string;
      };
    };
    readonly asset: string;
  };
}

/** `upload_image` registration response fields (linkedin_api.py:132-134). */
export function linkedinUploadValues(registration: LinkedinUploadRegistration): {
  uploadUrl: string;
  imageUrn: string;
} {
  return {
    uploadUrl: registration.value.uploadMechanism[LINKEDIN_UPLOAD_MECHANISM].uploadUrl,
    imageUrn: registration.value.asset,
  };
}

/** The image size guard (linkedin_api.py:116-117). */
export function isLinkedinImageTooLarge(byteLength: number): boolean {
  return byteLength > LINKEDIN_IMAGE_MAX_BYTES;
}

export interface LinkedinUgcPostInput {
  readonly authorId: string;
  readonly imageUrn: string;
  readonly imageTitle: string;
  readonly text?: string;
  readonly imageDescription?: string;
}

export interface LinkedinMediaObject {
  readonly status: 'READY';
  readonly media: string;
  readonly title: { readonly text: string };
  description?: { readonly text: string };
}

export interface LinkedinUgcPostPayload {
  readonly author: string;
  readonly lifecycleState: 'PUBLISHED';
  readonly specificContent: {
    readonly 'com.linkedin.ugc.ShareContent': {
      readonly shareCommentary: { readonly text: string };
      readonly shareMediaCategory: 'IMAGE';
      readonly media: readonly LinkedinMediaObject[];
    };
  };
  readonly visibility: {
    readonly 'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC';
  };
}

/** `post_image` UGC payload (linkedin_api.py:148-190), without the HTTP call. */
export function buildLinkedinUgcPostPayload(input: LinkedinUgcPostInput): LinkedinUgcPostPayload {
  const media: LinkedinMediaObject = {
    status: 'READY',
    media: input.imageUrn,
    title: { text: input.imageTitle },
    ...(input.imageDescription ? { description: { text: input.imageDescription } } : {}),
  };
  return {
    author: `urn:li:person:${input.authorId}`,
    lifecycleState: 'PUBLISHED',
    specificContent: {
      'com.linkedin.ugc.ShareContent': {
        shareCommentary: { text: input.text || '' },
        shareMediaCategory: 'IMAGE',
        media: [media],
      },
    },
    visibility: {
      'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC',
    },
  };
}

export type LinkedinAuthState = 'missing' | 'error' | 'success';

export interface LinkedinCallbackInput {
  readonly error?: string | false;
  readonly accessToken?: string | false;
  readonly code?: string | false;
  /** The code exchange raised UserError. */
  readonly tokenExchangeFailed?: boolean;
}

export interface LinkedinCallbackPlan {
  readonly authState: LinkedinAuthState;
  readonly exchangeCode: boolean;
}

/**
 * `linkedin_share_callback` branches (marketing_card_linkedin.py:44-87): an
 * error or no credential is missing, a code is exchanged (error on a UserError),
 * and a provided access token goes straight to success.
 */
export function planLinkedinCallback(input: LinkedinCallbackInput): LinkedinCallbackPlan {
  if (input.error || (!input.accessToken && !input.code)) {
    return { authState: 'missing', exchangeCode: false };
  }
  if (!input.accessToken) {
    return input.tokenExchangeFailed
      ? { authState: 'error', exchangeCode: false }
      : { authState: 'success', exchangeCode: true };
  }
  return { authState: 'success', exchangeCode: false };
}
