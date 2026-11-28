import type { SkillResponseDto } from '../../jobs/models/job-response';

export interface CandidateResponseDto {
  readonly id: string;
  readonly name: string;
  readonly lastName: string;
  readonly email: string;
  readonly description: string;
  readonly birthDate: string;
  readonly skills: readonly SkillResponseDto[];
}
