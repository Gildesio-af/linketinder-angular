import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthSession } from '../../../../core/auth/auth-session';
import { CandidateLayout } from './candidate-layout';

describe('CandidateLayout', () => {
  const clearSession = vi.fn();
  beforeEach(() => {
    clearSession.mockReset();
    TestBed.configureTestingModule({ imports: [CandidateLayout], providers: [
      provideRouter([]),
      { provide: AuthSession, useValue: { token: signal('token'), payload: signal({ sub: 'candidate-1' }), clearSession } },
    ] });
  });
  it('provides navigation to jobs, matches and candidate profile', async () => {
    const fixture = TestBed.createComponent(CandidateLayout);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('a[href="/candidates/jobs"]')).toBeTruthy();
    expect(element.querySelector('a[href="/candidates/matches"]')).toBeTruthy();
    expect(element.querySelector('a[href="/candidates/profile"]')).toBeTruthy();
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
});
