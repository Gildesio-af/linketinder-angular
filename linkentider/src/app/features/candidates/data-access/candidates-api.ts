import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { CandidateRegistrationRequest } from '../models/candidate-registration-request';
import type { CandidateSkillCountResponse } from '../models/candidate-skill-count-response';
import type { CandidateResponseDto } from '../models/candidate-response';

@Service()
export class CandidatesApi {
  private readonly http = inject(HttpClient);

  getById(candidateId: string, token: string): Observable<CandidateResponseDto> {
    return this.http.get<CandidateResponseDto>(
      `${environment.apiUrl}/core/candidates/${encodeURIComponent(candidateId)}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
  }

  countBySkills(skillIds: readonly string[], token: string): Observable<readonly CandidateSkillCountResponse[]> {
    return this.http.get<readonly CandidateSkillCountResponse[]>(
      `${environment.apiUrl}/core/candidates/skills/count`,
      {
        params: { skillIds: skillIds.join(',') },
        headers: { Authorization: `Bearer ${token}` },
      },
    );
  }

  register(request: CandidateRegistrationRequest): Observable<void> {
    return this.http.post<void>(`${environment.apiUrl}/core/candidates`, request);
  }
}
