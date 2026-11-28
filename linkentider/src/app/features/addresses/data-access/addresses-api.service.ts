import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { AddressCreateDto, AddressResponseDto, AddressUpdateDto } from '../models/address';

@Service()
export class AddressesApiService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/core/addresses`;

  getById(addressId: string, token: string): Observable<AddressResponseDto> {
    return this.http.get<AddressResponseDto>(`${this.url}/${encodeURIComponent(addressId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  }

  listByUser(userId: string, token: string): Observable<readonly AddressResponseDto[]> {
    return this.http.get<readonly AddressResponseDto[]>(
      `${this.url}/user/${encodeURIComponent(userId)}`,
      {
        headers: { Authorization: `Bearer ${token}` },
      },
    );
  }

  create(request: AddressCreateDto, token: string): Observable<AddressResponseDto> {
    return this.http.post<AddressResponseDto>(this.url, request, {
      headers: { Authorization: `Bearer ${token}` },
    });
  }

  update(
    addressId: string,
    request: AddressUpdateDto,
    token: string,
  ): Observable<AddressResponseDto> {
    return this.http.put<AddressResponseDto>(
      `${this.url}/${encodeURIComponent(addressId)}`,
      request,
      {
        headers: { Authorization: `Bearer ${token}` },
      },
    );
  }
}
