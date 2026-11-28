import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthSession } from '../../../../core/auth/auth-session';
import { CandidatesApi } from '../../data-access/candidates-api';
import { CandidateLayout } from './candidate-layout';

describe('CandidateLayout', () => {
  const clearSession = vi.fn();
  const getById = vi.fn();
  beforeEach(() => {
    clearSession.mockReset();
    getById.mockReset().mockReturnValue(of({ name: 'Ana', lastName: 'Silva', email: 'ana@example.com', description: 'Aprendizado Angular', skills: [] }));
    TestBed.configureTestingModule({ imports: [CandidateLayout], providers: [
      provideRouter([]),
      { provide: AuthSession, useValue: { token: signal('token'), payload: signal({ sub: 'candidate-1' }), clearSession } },
      { provide: CandidatesApi, useValue: { getById } },
    ] });
  });
  it('loads the current profile and provides candidate navigation', async () => {
    const fixture = TestBed.createComponent(CandidateLayout);
    await fixture.whenStable();
    expect(getById).toHaveBeenCalledWith('candidate-1', 'token');
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('a[href="/candidates/jobs"]')).toBeTruthy();
    expect(element.querySelector('a[href="/candidates/matches"]')).toBeTruthy();
    expect(element.querySelector('.profile-info')?.textContent).toContain('Ana Silva');
  });
  it('clears the session and navigates to login on logout', async () => {
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(CandidateLayout);
    await fixture.whenStable();
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button')?.click();
    expect(clearSession).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledWith('/login');
  });
  it('shows profile errors without preventing page navigation', async () => {
    getById.mockReturnValue(throwError(() => new Error('offline')));
    const fixture = TestBed.createComponent(CandidateLayout);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent).toContain('Não foi possível carregar o perfil');
  });
});
