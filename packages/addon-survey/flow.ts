// Public entry point: pure ports of the survey.user_input answer saving and
// conditional/post-submit flow. Implementation lives in lib/ and is private
// (packages/README.md). docs/diff/survey.md maps every method.

export type {
  LineAnswerValues,
  LineAnswerValuesInput,
  LineChoiceInput,
  LineChoicePlan,
  LineCommentValues,
  LineCommentValuesInput,
  LineMatrixInput,
  LineMatrixPlan,
  SaveLinesBranch,
  SaveLinesPlan,
  SaveLinesPlanInput,
} from './lib/save-lines';
export {
  computeLineAnswerValues,
  computeLineCommentValues,
  planLineChoice,
  planLineMatrix,
  planSaveLines,
} from './lib/save-lines';

export type {
  ConditionalMaps,
  ConditionalValues,
  ConditionalValuesInput,
  LastPostSubmitInput,
  NextPostSubmitInput,
  PostSubmitInput,
  PostSubmitLine,
  PostSubmitQuestionRef,
  PrintQuestionsInput,
} from './lib/post-submit';
export {
  computeConditionalValues,
  computeNextPostSubmitPageOrQuestion,
  computePostSubmitQuestions,
  computePrintQuestionIds,
  getInactiveConditionalQuestions,
  getSelectedSuggestedAnswers,
  isLastPostSubmitPageOrQuestion,
  selectInactiveAnswerLineIds,
} from './lib/post-submit';
