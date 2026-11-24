import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { CompanyRegistrationRequest } from '../models/company-registration-request';

@Service()
export class CompaniesApiService {
  private readonly http = inject(HttpClient);

  register(request: CompanyRegistrationRequest): Observable<void> {
    return this.http.post<void>(`${environment.apiUrl}/core/companies`, request);
  }
}
