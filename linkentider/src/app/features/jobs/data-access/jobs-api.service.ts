import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { EMPTY, Observable, expand, reduce } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { JobUpdateDto } from '../models/job-update';
import type { JobCreateDto } from '../models/job-create';
import type { JobResponseDto, JobsPageResponseDto } from '../models/job-response';

@Service()
export class JobsApiService {
  private readonly http = inject(HttpClient);

  create(request: JobCreateDto, token: string): Observable<JobResponseDto> {
    return this.http.post<JobResponseDto>(`${environment.apiUrl}/core/jobs`, request, {
      headers: { Authorization: `Bearer ${token}` },
    });
  }

  update(jobId: string, request: JobUpdateDto, token: string): Observable<unknown> {
    return this.http.put(`${environment.apiUrl}/core/jobs/${encodeURIComponent(jobId)}`, request, {
      headers: { Authorization: `Bearer ${token}` },
    });
  }

  delete(jobId: string, token: string): Observable<unknown> {
    return this.http.delete(`${environment.apiUrl}/core/jobs/${encodeURIComponent(jobId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  }

  getById(jobId: string, token: string): Observable<JobResponseDto> {
    return this.http.get<JobResponseDto>(
      `${environment.apiUrl}/core/jobs/${encodeURIComponent(jobId)}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
  }

  listByCompany(companyId: string, token: string): Observable<readonly JobResponseDto[]> {
    return this.listPage(companyId, token, 0).pipe(
      expand((response) =>
        response.page.number + 1 < response.page.totalPages
          ? this.listPage(companyId, token, response.page.number + 1)
          : EMPTY,
      ),
      reduce((jobs, response) => [...jobs, ...response.content], [] as readonly JobResponseDto[]),
    );
  }

  private listPage(
    companyId: string,
    token: string,
    page: number,
  ): Observable<JobsPageResponseDto> {
    return this.http.get<JobsPageResponseDto>(
      `${environment.apiUrl}/core/jobs/companies/${encodeURIComponent(companyId)}`,
      { headers: { Authorization: `Bearer ${token}` }, params: { page } },
    );
  }
}
