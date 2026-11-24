import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { environment } from '../../../../environments/environment.development';
import { AuthApi } from './auth-api';

describe('AuthApi', () => {
  let service: AuthApi;
  let http: HttpTestingController;
  const loginUrl = `${environment.apiUrl}/core/auth/login`;
  const credentials = { email: 'candidato@example.com', password: 'senha-teste' };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AuthApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('envia as credenciais via POST e retorna a resposta de login', () => {
    const next = vi.fn();
    service.login(credentials).subscribe({ next });

    const request = http.expectOne({ method: 'POST', url: loginUrl });
    expect(request.request.body).toEqual(credentials);

    const response = { token: 'token-de-teste' };
    request.flush(response);

    expect(next).toHaveBeenCalledExactlyOnceWith(response);
  });

  it.each([404, 500])('propaga a resposta de erro HTTP %i', (status) => {
    const next = vi.fn();
    const error = vi.fn();
    service.login(credentials).subscribe({ next, error });

    const body = { message: 'Falha no login' };
    http.expectOne(loginUrl).flush(body, { status, statusText: 'Erro' });

    expect(next).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledExactlyOnceWith(expect.any(HttpErrorResponse));
    expect(error).toHaveBeenCalledWith(expect.objectContaining({ status, error: body }));
  });

  it('propaga um erro de rede com status 0', () => {
    const next = vi.fn();
    const error = vi.fn();
    service.login(credentials).subscribe({ next, error });

    const networkError = new ProgressEvent('error');
    http.expectOne(loginUrl).error(networkError);

    expect(next).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ status: 0, error: networkError }),
    );
  });
});
