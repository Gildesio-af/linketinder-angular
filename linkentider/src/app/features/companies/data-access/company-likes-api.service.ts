import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { EMPTY, Observable, expand, reduce } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type {
  CompanyLikeResponseDto,
  CompanyLikesPageResponseDto,
} from '../models/company-like-response';

@Service()
export class CompanyLikesApiService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/core/companies/likes`;

  list(token: string): Observable<readonly CompanyLikeResponseDto[]> {
    return this.listPage(0, token).pipe(
      expand((response) =>
        response.page.number + 1 < response.page.totalPages
          ? this.listPage(response.page.number + 1, token)
          : EMPTY,
      ),
      reduce(
        (likes, response) => [...likes, ...response.content],
        [] as readonly CompanyLikeResponseDto[],
      ),
    );
  }

  like(candidateId: string, token: string): Observable<void> {
    return this.http.post<void>(`${this.url}/${encodeURIComponent(candidateId)}`, null, {
      headers: { Authorization: `Bearer ${token}` },
    });
  }

  dislike(candidateId: string, token: string): Observable<void> {
    return this.http.delete<void>(`${this.url}/${encodeURIComponent(candidateId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  }

  private listPage(page: number, token: string): Observable<CompanyLikesPageResponseDto> {
    return this.http.get<CompanyLikesPageResponseDto>(this.url, {
      params: { page },
      headers: { Authorization: `Bearer ${token}` },
    });
  }
}
