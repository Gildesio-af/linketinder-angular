import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { PageResponse } from '../../../shared/models/page-response';
import type { SkillResponseDto } from '../models/skill';

@Service()
export class SkillsApiService {
  private readonly http = inject(HttpClient);

  list(page: number, token: string): Observable<PageResponse<SkillResponseDto>> {
    return this.http.get<PageResponse<SkillResponseDto>>(`${environment.apiUrl}/skill/skills`, {
      params: { page },
      headers: { Authorization: `Bearer ${token}` },
    });
  }

  findByName(name: string, token: string): Observable<SkillResponseDto> {
    return this.http.get<SkillResponseDto>(
      `${environment.apiUrl}/skills/skills/name/${encodeURIComponent(name)}`,
      {
        headers: { Authorization: `Bearer ${token}` },
      },
    );
  }

  create(name: string, token: string): Observable<SkillResponseDto> {
    return this.http.post<SkillResponseDto>(
      `${environment.apiUrl}/skill/skills`,
      { name },
      {
        headers: { Authorization: `Bearer ${token}` },
      },
    );
  }
}
