import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { SkillAssociationCreateDto } from '../../skills/models/skill';

@Service()
export class CandidateSkillsApiService {
  private readonly http = inject(HttpClient);

  associateBatch(
    request: readonly SkillAssociationCreateDto[],
    token: string,
  ): Observable<unknown> {
    return this.http.post(`${environment.apiUrl}/skill/users/skills/batch`, request, {
      headers: { Authorization: `Bearer ${token}` },
    });
  }
}
