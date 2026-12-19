import { describe, expect, test } from 'bun:test';

import {
  canPublishChannel,
  canPublishSlide,
  canUploadChannel,
  channelActionRights,
  channelAllowsComment,
  slideMarkCompleteActions,
} from '../index';

// Odoo 20 source: website_slides/models/slide_channel.py:362-367,381-404,
// 446-462 and slide_slide.py:222-237,593-596.

const uploadBase = {
  userId: 1n,
  currentUserId: 2n,
  uploadGroupIds: [] as bigint[],
  userGroupIds: [] as bigint[],
  hasManagerGroup: false,
};

describe('canUploadChannel (:381-390)', () => {
  test('the responsible uploads even without groups', () => {
    expect(canUploadChannel({ ...uploadBase, userId: 2n })).toBe(true);
  });

  test('upload groups decide by intersection', () => {
    expect(
      canUploadChannel({
        ...uploadBase,
        uploadGroupIds: [3n, 4n],
        userGroupIds: [4n],
        hasManagerGroup: false,
      }),
    ).toBe(true);
    expect(
      canUploadChannel({
        ...uploadBase,
        uploadGroupIds: [3n],
        userGroupIds: [4n],
        hasManagerGroup: true,
      }),
    ).toBe(false);
  });

  test('without upload groups the manager group decides', () => {
    expect(canUploadChannel({ ...uploadBase, hasManagerGroup: true })).toBe(true);
    expect(canUploadChannel(uploadBase)).toBe(false);
  });
});

describe('canPublishChannel (:392-404)', () => {
  const base = { canUpload: true, userId: 1n, currentUserId: 2n, hasManagerGroup: false };

  test('publishing needs upload rights', () => {
    expect(canPublishChannel({ ...base, canUpload: false, hasManagerGroup: true })).toBe(false);
  });

  test('the responsible publishes', () => {
    expect(canPublishChannel({ ...base, userId: 2n })).toBe(true);
  });

  test('other uploaders need the manager group', () => {
    expect(canPublishChannel(base)).toBe(false);
    expect(canPublishChannel({ ...base, hasManagerGroup: true })).toBe(true);
  });
});

describe('canPublishSlide (:593-596)', () => {
  test('a slide follows its channel', () => {
    expect(canPublishSlide(true)).toBe(true);
    expect(canPublishSlide(false)).toBe(false);
  });
});

describe('channelAllowsComment (:362-367)', () => {
  test('documentation channels disallow comments', () => {
    expect(channelAllowsComment('documentation')).toBe(false);
    expect(channelAllowsComment('training')).toBe(true);
  });
});

describe('channelActionRights (:446-462)', () => {
  const base = {
    canPublish: false,
    isMember: true,
    userKarma: 5,
    karmaReview: 10,
    karmaSlideComment: 3,
    karmaSlideVote: 3,
  };

  test('publishers may do everything', () => {
    expect(channelActionRights({ ...base, canPublish: true })).toEqual({
      canReview: true,
      canComment: true,
      canVote: true,
    });
  });

  test('non-members may do nothing', () => {
    expect(channelActionRights({ ...base, isMember: false, userKarma: 100 })).toEqual({
      canReview: false,
      canComment: false,
      canVote: false,
    });
  });

  test('members need the karma of each action', () => {
    expect(channelActionRights(base)).toEqual({
      canReview: false,
      canComment: true,
      canVote: true,
    });
    expect(channelActionRights({ ...base, userKarma: 2 })).toEqual({
      canReview: false,
      canComment: false,
      canVote: false,
    });
    expect(channelActionRights({ ...base, userKarma: 10 })).toEqual({
      canReview: true,
      canComment: true,
      canVote: true,
    });
  });
});

describe('slideMarkCompleteActions (:222-237)', () => {
  const base = {
    websitePublished: true,
    isMember: true,
    slideCategory: 'document',
    hasQuestions: false,
  };

  test('a member of a published slide can mark both ways', () => {
    expect(slideMarkCompleteActions(base)).toEqual({
      canSelfMarkCompleted: true,
      canSelfMarkUncompleted: true,
    });
  });

  test('a quiz or a slide with questions cannot be marked completed', () => {
    expect(slideMarkCompleteActions({ ...base, slideCategory: 'quiz' }).canSelfMarkCompleted).toBe(
      false,
    );
    expect(slideMarkCompleteActions({ ...base, hasQuestions: true }).canSelfMarkCompleted).toBe(
      false,
    );
  });

  test('an unpublished slide or non-member can do nothing', () => {
    for (const values of [
      { ...base, websitePublished: false },
      { ...base, isMember: false },
    ]) {
      expect(slideMarkCompleteActions(values)).toEqual({
        canSelfMarkCompleted: false,
        canSelfMarkUncompleted: false,
      });
    }
  });
});
