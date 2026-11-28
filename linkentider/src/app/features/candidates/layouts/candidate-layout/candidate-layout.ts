import { NgOptimizedImage } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { CandidatesApi } from '../../data-access/candidates-api';
import type { CandidateResponseDto } from '../../models/candidate-response';
import { AuthSession } from '../../../../core/auth/auth-session';
@Component({
  selector: 'app-candidate-layout',
  imports: [NgOptimizedImage, RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './candidate-layout.html',
  styleUrl: './candidate-layout.css',
})
export class CandidateLayout {
  readonly session = inject(AuthSession);
  private readonly router = inject(Router);
  readonly profile = signal<CandidateResponseDto | null>(null);
  readonly profileLoading = signal(false);
  readonly profileError = signal('');
  constructor() {
    const api = inject(CandidatesApi);
    toObservable(this.session.token)
      .pipe(
        switchMap((token) => {
          const userId = this.session.payload()?.sub;
          if (!token || !userId)
            return of({ profile: null, loading: false, error: 'Sessão indisponível.' });
          return api.getById(userId, token).pipe(
            map((profile) => ({ profile, loading: false, error: '' })),
            startWith({ profile: null, loading: true, error: '' }),
            catchError(() =>
              of({ profile: null, loading: false, error: 'Não foi possível carregar o perfil.' }),
            ),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((state) => {
        this.profile.set(state.profile);
        this.profileLoading.set(state.loading);
        this.profileError.set(state.error);
      });
  }
  logout(): void {
    this.session.clearSession();
    void this.router.navigateByUrl('/login');
  }
}
