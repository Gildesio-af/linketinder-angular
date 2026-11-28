import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, forkJoin, map, of, startWith, Subject, switchMap } from 'rxjs';
import { AuthSession } from '../../../../core/auth/auth-session';
import { CandidatesApi } from '../../../candidates/data-access/candidates-api';
import { JobsApiService } from '../../../jobs/data-access/jobs-api.service';
import { MatchesApiService } from '../../data-access/matches-api.service';
import type { CompanyMatch } from '../../models/company-match';
import { MatchCard } from '../../components/match-card/match-card';

@Component({
  selector: 'app-company-matches',
  imports: [MatchCard],
  templateUrl: './company-matches.html',
  styleUrl: './company-matches.css',
})
export class CompanyMatches {
  private readonly refresh = new Subject<void>();
  readonly matches = signal<readonly CompanyMatch[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  constructor() {
    const session = inject(AuthSession);
    const matchesApi = inject(MatchesApiService);
    const candidatesApi = inject(CandidatesApi);
    const jobsApi = inject(JobsApiService);

    combineLatest([toObservable(session.token), this.refresh.pipe(startWith(undefined))]).pipe(
      switchMap(([token]) => {
        if (!token) {
          return of({ matches: [], loading: false, error: 'Entre na sua conta para consultar seus matches.' });
        }
        return matchesApi.list(token).pipe(
          switchMap((matches) => matches.length === 0 ? of([]) : forkJoin(
            matches.map((match) => forkJoin({
              candidate: candidatesApi.getById(match.candidateId, token).pipe(catchError(() => of(null))),
              job: jobsApi.getById(match.jobId, token).pipe(catchError(() => of(null))),
            }).pipe(map((details): CompanyMatch => ({ match, ...details })))),
          )),
          map((matches) => ({ matches, loading: false, error: null })),
          startWith({ matches: [], loading: true, error: null }),
          catchError(() => of({ matches: [], loading: false, error: 'Não foi possível carregar os matches. Tente novamente.' })),
        );
      }),
      takeUntilDestroyed(),
    ).subscribe((state) => {
      this.matches.set(state.matches);
      this.loading.set(state.loading);
      this.error.set(state.error);
    });
  }

  reload(): void {
    this.refresh.next();
  }
}
