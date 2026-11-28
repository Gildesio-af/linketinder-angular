import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { CompanyRegistrationRequest } from '../models/company-registration-request';
import type { CompanyResponseDto, CompanyUpdateDto } from '../models/company-profile';

@Service()
export class CompaniesApiService {
  private readonly http = inject(HttpClient);

  register(request: CompanyRegistrationRequest): Observable<void> {
    return this.http.post<void>(`${environment.apiUrl}/core/companies`, request);
  }

  getProfile(companyId: string, token: string): Observable<CompanyResponseDto> {
    return this.http.get<CompanyResponseDto>(
      `${environment.apiUrl}/core/companies/${encodeURIComponent(companyId)}`,
      {
        headers: { Authorization: `Bearer ${token}` },
      },
    );
  }

  updateProfile(request: CompanyUpdateDto, token: string): Observable<CompanyResponseDto> {
    return this.http.put<CompanyResponseDto>(`${environment.apiUrl}/core/companies`, request, {
      headers: { Authorization: `Bearer ${token}` },
    });
  }

  deleteProfile(token: string): Observable<void> {
    return this.http.delete<void>(`${environment.apiUrl}/core/companies`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  }
}
