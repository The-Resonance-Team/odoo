// Odoo 20 source: odoo-old/addons/survey_crm/models/survey_survey.py:38-51
// (pinned 67611077d3ee). The action record lookup and its context string are
// the caller's.
import { describe, expect, test } from 'bun:test';

import {
  computeSurveyLeadsAction,
  computeSurveyLeadsActionContext,
  computeSurveyLeadsDomain,
} from '../index';

describe('computeSurveyLeadsDomain (survey_survey.py:46-50)', () => {
  test('the domain selects the leads referencing the surveys', () => {
    expect(
      computeSurveyLeadsDomain([
        { model: 'survey.survey', id: 1 },
        { model: 'survey.survey', id: 2 },
      ]),
    ).toEqual([['utm_reference', 'in', ['survey.survey,1', 'survey.survey,2']]]);
  });

  test('an empty survey set gives an empty in list', () => {
    expect(computeSurveyLeadsDomain([])).toEqual([['utm_reference', 'in', []]]);
  });
});

describe('computeSurveyLeadsActionContext (survey_survey.py:42-45)', () => {
  test('create is forced to false and the parsed context is kept', () => {
    expect(computeSurveyLeadsActionContext({ create: true, default_stage_id: 3 })).toEqual({
      create: false,
      default_stage_id: 3,
    });
  });

  test('an empty context only gets create false', () => {
    expect(computeSurveyLeadsActionContext({})).toEqual({ create: false });
  });
});

describe('computeSurveyLeadsAction (survey_survey.py:38-51)', () => {
  test('it returns the context and the domain together', () => {
    expect(
      computeSurveyLeadsAction([{ model: 'survey.survey', id: 7 }], { search_default_x: 1 }),
    ).toEqual({
      context: { search_default_x: 1, create: false },
      domain: [['utm_reference', 'in', ['survey.survey,7']]],
    });
  });
});
