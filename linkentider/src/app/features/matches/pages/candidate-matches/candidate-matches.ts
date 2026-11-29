import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Subject, catchError, combineLatest, forkJoin, map, of, startWith, switchMap } from 'rxjs';
import { AuthSession } from '../../../../core/auth/auth-session';
import { MatchesApiService } from '../../data-access/matches-api.service';
import type { CandidateMatch } from '../../models/candidate-match';
import { CandidateMatchCard } from '../../components/candidate-match-card/candidate-match-card';
import { JobsApiService } from '../../../jobs/data-access/jobs-api.service';
import { CompaniesApiService } from '../../../companies/data-access/companies-api.service';
@Component({
  selector: 'app-candidate-matches',
  imports: [CandidateMatchCard],
  templateUrl: './candidate-matches.html',
  styleUrl: './candidate-matches.css',
})
export class CandidateMatches {
  private readonly refresh = new Subject<void>();
  readonly matches = signal<readonly CandidateMatch[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  constructor() {
    const session = inject(AuthSession);
    const api = inject(MatchesApiService);
    const jobsApi = inject(JobsApiService);
    const companiesApi = inject(CompaniesApiService);
    combineLatest([toObservable(session.token), this.refresh.pipe(startWith(undefined))])
      .pipe(
        switchMap(([token]) => {
          const userId = session.payload()?.sub;
          if (!token || !userId)
            return of({
              matches: [],
              loading: false,
              error: 'Entre na sua conta para consultar seus matches.',
            });
          return api.list(token).pipe(
            map((matches) => matches.filter((match) => match.candidateId === userId)),
            switchMap((matches) =>
              matches.length === 0
                ? of([])
                : forkJoin(
                    matches.map((match) =>
                      forkJoin({
                        company: companiesApi
                          .getProfile(match.companyId, token)
                          .pipe(catchError(() => of(null))),
                        job: jobsApi.getById(match.jobId, token).pipe(catchError(() => of(null))),
                      }).pipe(map((details): CandidateMatch => ({ match, ...details }))),
                    ),
                  ),
            ),
            map((matches) => ({
              matches,
              loading: false,
              error: '',
            })),
            startWith({ matches: [], loading: true, error: '' }),
            catchError(() =>
              of({ matches: [], loading: false, error: 'Não foi possível carregar os matches.' }),
            ),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((state) => {
        this.matches.set(state.matches);
        this.loading.set(state.loading);
        this.error.set(state.error);
      });
  }
  reload(): void {
    if (!this.loading()) this.refresh.next();
  }
}
