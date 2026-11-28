import type { CandidateResponseDto } from '../../candidates/models/candidate-response';
import type { JobResponseDto } from '../../jobs/models/job-response';
import type { MatchResponseDto } from './match-response';

export interface CompanyMatch {
  readonly match: MatchResponseDto;
  readonly candidate: CandidateResponseDto | null;
  readonly job: JobResponseDto | null;
}
