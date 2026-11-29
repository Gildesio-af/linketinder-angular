import type { CompanyResponseDto } from '../../companies/models/company-profile';
import type { JobResponseDto } from '../../jobs/models/job-response';
import type { MatchResponseDto } from './match-response';

export interface CandidateMatch {
  readonly match: MatchResponseDto;
  readonly company: CompanyResponseDto | null;
  readonly job: JobResponseDto | null;
}
