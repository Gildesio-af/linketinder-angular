import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { CandidateRegistrationRequest } from '../models/candidate-registration-request';

@Service()
export class CandidatesApi {
  private readonly http = inject(HttpClient);

  register(request: CandidateRegistrationRequest): Observable<void> {
    return this.http.post<void>(`${environment.apiUrl}/core/candidates`, request);
  }
}
