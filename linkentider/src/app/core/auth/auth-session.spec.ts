import { TestBed } from '@angular/core/testing';
import { AuthSession } from './auth-session';

describe('AuthSession', () => {
  const tokenKey = 'auth_token';
  const token = 'token-de-teste';

  beforeEach(() => {
    sessionStorage.removeItem(tokenKey);
    TestBed.configureTestingModule({});
  });

  afterEach(() => sessionStorage.removeItem(tokenKey));

  it('inicia sem autenticação quando não há token armazenado', () => {
    const session = TestBed.inject(AuthSession);

    expect(session.token()).toBeNull();
    expect(session.getToken()).toBeNull();
    expect(session.isAuthenticated()).toBe(false);
  });

  it('restaura o token armazenado ao iniciar', () => {
    sessionStorage.setItem(tokenKey, token);

    const session = TestBed.inject(AuthSession);

    expect(session.token()).toBe(token);
    expect(session.getToken()).toBe(token);
    expect(session.isAuthenticated()).toBe(true);
  });

  it('atualiza os signals e substitui o token no armazenamento', () => {
    sessionStorage.setItem(tokenKey, token);
    const session = TestBed.inject(AuthSession);
    const newToken = 'novo-token-de-teste';

    session.setToken(newToken);

    expect(sessionStorage.getItem(tokenKey)).toBe(newToken);
    expect(session.token()).toBe(newToken);
    expect(session.getToken()).toBe(newToken);
    expect(session.isAuthenticated()).toBe(true);
  });

  it('remove o token e encerra a sessão', () => {
    const session = TestBed.inject(AuthSession);
    session.setToken(token);
    expect(session.isAuthenticated()).toBe(true);

    session.clearSession();

    expect(sessionStorage.getItem(tokenKey)).toBeNull();
    expect(session.token()).toBeNull();
    expect(session.getToken()).toBeNull();
    expect(session.isAuthenticated()).toBe(false);
  });

  it('deriva a empresa do subject apenas para ROLE_COMPANY e limpa ao sair', () => {
    const session = TestBed.inject(AuthSession);
    const companyToken = `header.${btoa(JSON.stringify({ sub: 'company-1', role: 'ROLE_COMPANY' }))}.signature`;
    session.setToken(companyToken);
    expect(session.companyId()).toBe('company-1');
    session.clearSession();
    expect(session.companyId()).toBeNull();
    session.setToken(`header.${btoa(JSON.stringify({ sub: 'candidate-1', role: 'ROLE_CANDIDATE' }))}.signature`);
    expect(session.companyId()).toBeNull();
  });
});
