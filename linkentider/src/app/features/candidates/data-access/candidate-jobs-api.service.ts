import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { EMPTY, Observable, expand, reduce } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { PageResponse } from '../../../shared/models/page-response';
import type { JobResponseDto } from '../../jobs/models/job-response';
import type { SkillLevel } from '../../skills/models/skill';

export interface UserSkillResponseDto {
  readonly userId: string;
  readonly skillId: string;
  readonly skillName: string;
  readonly level: SkillLevel;
}
export interface JobLikeResponseDto {
  readonly candidateId: string;
  readonly jobId: string;
}

@Service()
export class CandidateJobsApiService {
  private readonly http = inject(HttpClient);
  private readonly url = environment.apiUrl;
  listJobs(token: string): Observable<readonly JobResponseDto[]> {
    return this.listAll<JobResponseDto>('/core/jobs', token);
  }
  listLikes(token: string): Observable<readonly JobLikeResponseDto[]> {
    return this.listAll<JobLikeResponseDto>('/core/jobs/likes', token);
  }
  listSkills(userId: string, token: string): Observable<readonly UserSkillResponseDto[]> {
    return this.http.get<readonly UserSkillResponseDto[]>(
      `${this.url}/skill/users/skills/${encodeURIComponent(userId)}`,
      {
        headers: { Authorization: `Bearer ${token}` },
      },
    );
  }
  setLiked(jobId: string, liked: boolean, token: string): Observable<void> {
    const url = `${this.url}/core/jobs/likes/${encodeURIComponent(jobId)}`;
    const options = { headers: { Authorization: `Bearer ${token}` } };
    return liked ? this.http.post<void>(url, null, options) : this.http.delete<void>(url, options);
  }
  private listAll<T>(path: string, token: string): Observable<readonly T[]> {
    const page = (number: number) =>
      this.http.get<PageResponse<T>>(`${this.url}${path}`, {
        params: { page: number },
        headers: { Authorization: `Bearer ${token}` },
      });
    return page(0).pipe(
      expand((response) =>
        response.page.number + 1 < response.page.totalPages
          ? page(response.page.number + 1)
          : EMPTY,
      ),
      reduce((items, response) => [...items, ...response.content], [] as readonly T[]),
    );
  }
}
