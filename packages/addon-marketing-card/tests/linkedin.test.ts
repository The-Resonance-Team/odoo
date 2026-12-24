// Ports of the LinkedIn API payloads, callback branches and composer config.
// Odoo has no unit test for these; cases derive from linkedin_api.py,
// marketing_card_linkedin.py and linkedin_message_editor.js.
import { describe, expect, test } from 'bun:test';

import {
  LINKEDIN_API_ENDPOINT,
  LINKEDIN_COMPOSER_SELECTOR,
  LINKEDIN_IMAGE_MAX_BYTES,
  LINKEDIN_OAUTH_ENDPOINT,
  LINKEDIN_SHARE_CALLBACK_PATH,
  LINKEDIN_SHARE_SCOPES,
  LINKEDIN_TEXTAREA_MIN_HEIGHT,
  LINKEDIN_TEXTAREA_SELECTOR,
  buildLinkedinAccessTokenParams,
  buildLinkedinAuthorizationUrl,
  buildLinkedinUgcPostPayload,
  buildLinkedinUploadRegistrationPayload,
  isLinkedinImageTooLarge,
  linkedinHeaders,
  linkedinUploadValues,
  planLinkedinCallback,
} from '../index';

describe('endpoints and composer constants', () => {
  test('the API and OAuth endpoints are the class attributes', () => {
    expect(LINKEDIN_API_ENDPOINT).toBe('https://api.linkedin.com/v2');
    expect(LINKEDIN_OAUTH_ENDPOINT).toBe('https://www.linkedin.com/oauth/v2');
    expect(LINKEDIN_SHARE_CALLBACK_PATH).toBe('/cards/share/linkedin/callback');
    expect(LINKEDIN_SHARE_SCOPES).toBe('w_member_social openid profile');
  });

  test('the composer interaction targets the form and textarea', () => {
    expect(LINKEDIN_COMPOSER_SELECTOR).toBe('form.o_card_campaign_linkedin_share_composer_form');
    expect(LINKEDIN_TEXTAREA_SELECTOR).toBe("textarea[name='text']");
    expect(LINKEDIN_TEXTAREA_MIN_HEIGHT).toBe(128);
  });
});

describe('_get_headers (linkedin_api.py:32-37)', () => {
  test('a bearer header, or null when no token is set', () => {
    expect(linkedinHeaders('token-1')).toEqual({ Authorization: 'Bearer token-1' });
    expect(linkedinHeaders(false)).toBeNull();
  });
});

describe('get_authorization_url (linkedin_api.py:39-68)', () => {
  test('builds the own-account consent URL with the source parameters', () => {
    expect(
      buildLinkedinAuthorizationUrl({
        clientId: 'app 1',
        redirectUri: 'https://www.example.com/cards/share/linkedin/callback',
        state: '12',
        scope: LINKEDIN_SHARE_SCOPES,
      }),
    ).toBe(
      'https://www.linkedin.com/oauth/v2/authorization?client_id=app+1&redirect_uri=https%3A%2F%2Fwww.example.com%2Fcards%2Fshare%2Flinkedin%2Fcallback&response_type=code&state=12&scope=w_member_social+openid+profile',
    );
  });
});

describe('fetch_access_token (linkedin_api.py:70-98)', () => {
  test('the form parameters keep the source order', () => {
    expect(
      buildLinkedinAccessTokenParams({
        code: 'code-1',
        redirectUri: 'https://www.example.com/callback',
        clientId: 'app-1',
        clientSecret: 'secret-1',
      }),
    ).toEqual({
      grant_type: 'authorization_code',
      code: 'code-1',
      redirect_uri: 'https://www.example.com/callback',
      client_id: 'app-1',
      client_secret: 'secret-1',
    });
  });
});

describe('upload_image (linkedin_api.py:110-146)', () => {
  test('the registration payload is the feedshare image request', () => {
    expect(buildLinkedinUploadRegistrationPayload('owner-1')).toEqual({
      registerUploadRequest: {
        recipes: ['urn:li:digitalmediaRecipe:feedshare-image'],
        owner: 'urn:li:person:owner-1',
        serviceRelationships: [
          {
            relationshipType: 'OWNER',
            identifier: 'urn:li:userGeneratedContent',
          },
        ],
      },
    });
  });

  test('the upload url and image urn are read from the response', () => {
    expect(
      linkedinUploadValues({
        value: {
          uploadMechanism: {
            'com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest': {
              uploadUrl: 'https://upload.example/1',
            },
          },
          asset: 'urn:li:digitalmediaAsset:1',
        },
      }),
    ).toEqual({ uploadUrl: 'https://upload.example/1', imageUrn: 'urn:li:digitalmediaAsset:1' });
  });

  test('the 100MB limit is exclusive', () => {
    expect(LINKEDIN_IMAGE_MAX_BYTES).toBe(100_000_000);
    expect(isLinkedinImageTooLarge(100_000_000)).toBe(false);
    expect(isLinkedinImageTooLarge(100_000_001)).toBe(true);
  });
});

describe('post_image (linkedin_api.py:148-190)', () => {
  const base = {
    authorId: 'author-1',
    imageUrn: 'urn:li:digitalmediaAsset:1',
    imageTitle: 'Card',
    text: 'Hello',
  };

  test('builds the public single-image UGC post', () => {
    expect(buildLinkedinUgcPostPayload(base)).toEqual({
      author: 'urn:li:person:author-1',
      lifecycleState: 'PUBLISHED',
      specificContent: {
        'com.linkedin.ugc.ShareContent': {
          shareCommentary: { text: 'Hello' },
          shareMediaCategory: 'IMAGE',
          media: [
            {
              status: 'READY',
              media: 'urn:li:digitalmediaAsset:1',
              title: { text: 'Card' },
            },
          ],
        },
      },
      visibility: { 'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC' },
    });
  });

  test('an empty text becomes an empty commentary and a description is optional', () => {
    const payload = buildLinkedinUgcPostPayload({ ...base, text: '', imageDescription: 'Alt' });
    const content = payload.specificContent['com.linkedin.ugc.ShareContent'];
    expect(content.shareCommentary).toEqual({ text: '' });
    expect(content.media[0]?.description).toEqual({ text: 'Alt' });
    expect(
      buildLinkedinUgcPostPayload(base).specificContent['com.linkedin.ugc.ShareContent'].media[0]
        ?.description,
    ).toBeUndefined();
  });
});

describe('linkedin_share_callback branches (marketing_card_linkedin.py:44-87)', () => {
  test('missing credentials or an error render the missing state', () => {
    expect(planLinkedinCallback({ error: 'denied' })).toEqual({
      authState: 'missing',
      exchangeCode: false,
    });
    expect(planLinkedinCallback({})).toEqual({ authState: 'missing', exchangeCode: false });
  });

  test('a code is exchanged, and a failed exchange renders the error state', () => {
    expect(planLinkedinCallback({ code: 'code-1' })).toEqual({
      authState: 'success',
      exchangeCode: true,
    });
    expect(planLinkedinCallback({ code: 'code-1', tokenExchangeFailed: true })).toEqual({
      authState: 'error',
      exchangeCode: false,
    });
  });

  test('an access token goes straight to success', () => {
    expect(planLinkedinCallback({ accessToken: 'token-1', code: 'code-1' })).toEqual({
      authState: 'success',
      exchangeCode: false,
    });
  });
});
