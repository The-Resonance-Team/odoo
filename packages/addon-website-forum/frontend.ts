// Public entry point: website_forum browser helpers.
// docs/diff/website_forum.md maps every method.

export {
  activityTabFromHref,
  flagErrorMessage,
  formValidity,
  hasFullEdit,
  karmaRequiredMessage,
  parsePostRecordInfo,
  parseSpamIds,
  socialSharePlan,
  socialShareStorageValue,
  spamSearchDomain,
  voteDisplayState,
  voteErrorMessage,
} from './lib/frontend';
export type {
  FormValidity,
  FormValidityValues,
  RecordInfo,
  SocialSharePlan,
  VoteDisplayState,
  VoteDisplayValues,
} from './lib/frontend';

export {
  FORUM_EXCLUDED_POWERBOX_COMMANDS,
  FORUM_WELCOME_COOKIE_MAX_AGE,
  cleanImageClassNames,
  createTagChoices,
  expandAnswerAction,
  fontTypeItems,
  forumRegisterLoginUrl,
  pluginIdsForMode,
  powerboxItems,
  resizerHeight,
  showCreateTagOption,
  tagsWrapperDefaultValue,
  wysiwygContent,
} from './lib/editor';
export type {
  CreateTagValues,
  ExpandAnswerAction,
  FontTypeItem,
  WysiwygContentValues,
} from './lib/editor';
