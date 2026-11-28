import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { EMPTY, Observable, expand, reduce } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { PageResponse } from '../../../shared/models/page-response';
import type { CountryResponseDto } from '../models/address';

@Service()
export class CountriesApiService {
  private readonly http = inject(HttpClient);

  list(token: string): Observable<readonly CountryResponseDto[]> {
    return this.listPage(0, token).pipe(
      expand((response) =>
        response.page.number + 1 < response.page.totalPages
          ? this.listPage(response.page.number + 1, token)
          : EMPTY,
      ),
      reduce(
        (countries, response) => [...countries, ...response.content],
        [] as readonly CountryResponseDto[],
      ),
    );
  }

  private listPage(page: number, token: string): Observable<PageResponse<CountryResponseDto>> {
    return this.http.get<PageResponse<CountryResponseDto>>(`${environment.apiUrl}/core/countries`, {
      params: { page },
      headers: { Authorization: `Bearer ${token}` },
    });
  }
}
