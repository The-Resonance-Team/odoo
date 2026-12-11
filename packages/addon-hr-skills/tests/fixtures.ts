// Shared plain-value fixtures for the addon-hr-skills tests.
// Records mirror the fields the ports read; no ORM is involved.

import type { IndividualSkillRef, SkillLevelRef, SkillTypeRef } from '../index';

export function level(values: Partial<SkillLevelRef> & { id: bigint }): SkillLevelRef {
  return {
    name: `Level ${values.id}`,
    levelProgress: 0,
    defaultLevel: false,
    ...values,
  };
}

export function skillType(values: Partial<SkillTypeRef> & { id: bigint }): SkillTypeRef {
  return {
    name: `Type ${values.id}`,
    sequence: 0,
    isCertification: false,
    color: 0,
    levelsCount: 0,
    skillIds: [],
    ...values,
  };
}

export function individualSkill(
  values: Partial<IndividualSkillRef> & { id: bigint },
): IndividualSkillRef {
  return {
    linkedId: 1n,
    skillId: 10n,
    skillLevelId: 100n,
    skillTypeId: 1000n,
    validFrom: '2024-01-01',
    validTo: null,
    isCertification: false,
    displayName: `Skill ${values.id}: Level`,
    ...values,
  };
}
