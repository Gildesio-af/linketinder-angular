import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { EMPTY, Observable, expand, reduce } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { MatchResponseDto, MatchesPageResponseDto } from '../models/match-response';

@Service()
export class MatchesApiService {
  private readonly http = inject(HttpClient);

  list(token: string): Observable<readonly MatchResponseDto[]> {
    return this.listPage(token, 0).pipe(
      expand((response) => response.page.number + 1 < response.page.totalPages
        ? this.listPage(token, response.page.number + 1)
        : EMPTY),
      reduce((matches, response) => [...matches, ...response.content], [] as readonly MatchResponseDto[]),
    );
  }

  private listPage(token: string, page: number): Observable<MatchesPageResponseDto> {
    return this.http.get<MatchesPageResponseDto>(`${environment.apiUrl}/core/matches`, {
      headers: { Authorization: `Bearer ${token}` },
      params: { page },
    });
  }
}
