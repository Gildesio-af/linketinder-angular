import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { SkillAssociationCreateDto } from '../../skills/models/skill';

@Service()
export class JobSkillsApiService {
  private readonly http = inject(HttpClient);

  remove(jobId: string, skillId: string, token: string): Observable<void> {
    return this.http.delete<void>(
      `${environment.apiUrl}/skill/jobs/${encodeURIComponent(jobId)}/skills/${encodeURIComponent(skillId)}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
  }

  associate(jobId: string, request: SkillAssociationCreateDto, token: string): Observable<void> {
    return this.http.post<void>(
      `${environment.apiUrl}/skill/jobs/${encodeURIComponent(jobId)}/skills`,
      request,
      {
        headers: { Authorization: `Bearer ${token}` },
      },
    );
  }
}
