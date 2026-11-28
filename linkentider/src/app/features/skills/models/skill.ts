export interface SkillResponseDto {
  readonly id: string;
  readonly name: string;
}

export type SkillLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';

export interface SkillAssociationCreateDto {
  readonly skillId: string;
  readonly level: SkillLevel;
}

export interface SkillSelection {
  readonly skillId: string;
  readonly name: string;
  readonly level: SkillLevel | '';
}

export const SKILL_LEVELS: readonly { value: SkillLevel; label: string }[] = [
  { value: 'BEGINNER', label: 'Iniciante' },
  { value: 'INTERMEDIATE', label: 'Intermediário' },
  { value: 'ADVANCED', label: 'Avançado' },
];
