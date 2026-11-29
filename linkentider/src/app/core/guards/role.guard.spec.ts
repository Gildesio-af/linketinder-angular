import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterOutlet, type Routes } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { CANDIDATE_ROUTES } from '../../features/candidates/routes/candidate.routes';
import { COMPANY_ROUTES } from '../../features/companies/routes/company.routes';
import { AuthSession } from '../auth/auth-session';

@Component({ imports: [RouterOutlet], template: '<router-outlet />' })
class TestPage {}

// Preserva as regras reais de navegação sem carregar telas que fazem chamadas HTTP.
function stubPages(config: Routes): Routes {
  return config.map((route) => ({
    ...route,
    ...(route.loadComponent ? { loadComponent: undefined, component: TestPage } : {}),
    ...(route.children ? { children: stubPages(route.children) } : {}),
  }));
}

function token(role: string, exp?: number): string {
  return `header.${btoa(JSON.stringify({ sub: 'user-1', role, ...(exp !== undefined ? { exp } : {}) }))}.signature`;
}

describe('Proteção das rotas por role', () => {
  const candidatePaths = ['/candidates/profile', '/candidates/jobs', '/candidates/matches'];
  const companyPaths = [
    '/companies/profile', '/companies/jobs', '/companies/jobs/create',
    '/companies/matches', '/companies/candidates', '/companies/user-1/candidates',
  ];

  beforeEach(() => {
    sessionStorage.removeItem('auth_token');
    TestBed.configureTestingModule({
      providers: [provideRouter(stubPages(routes).map((route) => {
        if (route.path === 'candidates' || route.path === 'companies') {
          return {
            ...route,
            loadChildren: undefined,
            children: stubPages(route.path === 'candidates' ? CANDIDATE_ROUTES : COMPANY_ROUTES),
          };
        }
        return route;
      }))],
    });
  });

  afterEach(() => sessionStorage.removeItem('auth_token'));

  it.each([...candidatePaths, ...companyPaths])('envia visitante de %s para o login', async (path) => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(path);
    expect(TestBed.inject(Router).url).toBe('/login');
  });

  it.each(candidatePaths)('permite candidato acessar %s', async (path) => {
    TestBed.inject(AuthSession).setToken(token('ROLE_CANDIDATE'));
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(path);
    expect(TestBed.inject(Router).url).toBe(path);
  });

  it.each(companyPaths)('permite empresa acessar %s', async (path) => {
    TestBed.inject(AuthSession).setToken(token('ROLE_COMPANY'));
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(path);
    expect(TestBed.inject(Router).url).toBe(path);
  });

  it.each(companyPaths)('redireciona candidato que tenta acessar %s', async (path) => {
    TestBed.inject(AuthSession).setToken(token('ROLE_CANDIDATE'));
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(path);
    expect(TestBed.inject(Router).url).toBe('/candidates/jobs');
  });

  it.each(candidatePaths)('redireciona empresa que tenta acessar %s', async (path) => {
    TestBed.inject(AuthSession).setToken(token('ROLE_COMPANY'));
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(path);
    expect(TestBed.inject(Router).url).toBe('/companies/user-1/candidates');
  });

  it.each(['invalid', token('ROLE_ADMIN'), token('ROLE_CANDIDATE', 1)])
    ('limpa sessão inválida, desconhecida ou expirada (caso %#)', async (value) => {
      const session = TestBed.inject(AuthSession);
      session.setToken(value);
      const harness = await RouterTestingHarness.create();
      await harness.navigateByUrl('/candidates/jobs');
      expect(TestBed.inject(Router).url).toBe('/login');
      expect(session.getToken()).toBeNull();
    });

  it('permite token com expiração futura', async () => {
    TestBed.inject(AuthSession).setToken(token('ROLE_CANDIDATE', Date.now() / 1000 + 3600));
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/candidates/jobs');
    expect(TestBed.inject(Router).url).toBe('/candidates/jobs');
  });

  it('revalida a sessão ao navegar entre páginas da mesma área', async () => {
    const session = TestBed.inject(AuthSession);
    session.setToken(token('ROLE_CANDIDATE'));
    const harness = await RouterTestingHarness.create('/candidates/jobs');
    session.clearSession();
    await harness.navigateByUrl('/candidates/profile');
    expect(TestBed.inject(Router).url).toBe('/login');
  });

  it.each(['/login', '/candidates/registration', '/companies/registration'])
    ('mantém %s público', async (path) => {
      const harness = await RouterTestingHarness.create();
      await harness.navigateByUrl(path);
      expect(TestBed.inject(Router).url).toBe(path);
    });
});
