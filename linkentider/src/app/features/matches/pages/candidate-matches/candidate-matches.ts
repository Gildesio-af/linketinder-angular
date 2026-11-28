import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Subject, catchError, combineLatest, map, of, startWith, switchMap } from 'rxjs';
import { AuthSession } from '../../../../core/auth/auth-session';
import { MatchesApiService } from '../../data-access/matches-api.service';
import type { MatchResponseDto } from '../../models/match-response';
@Component({
  selector: 'app-candidate-matches',
  template: `<h1 class="title-font">Meus Matches</h1>
    @if (loading()) {
      <p role="status">Carregando matches…</p>
    } @else if (error()) {
      <p role="alert">{{ error() }}</p>
      <button type="button" (click)="reload()">Tentar novamente</button>
    } @else {
      @for (match of matches(); track match.id) {
        <p>Interesse mútuo confirmado para a vaga {{ match.jobId }}.</p>
      } @empty {
        <p>Nenhum match no momento.</p>
      }
    }`,
  styles: `
    p {
      margin-block: 24px;
      line-height: 1.6;
      overflow-wrap: anywhere;
    }
    button {
      padding: 12px;
      cursor: pointer;
    }
  `,
})
export class CandidateMatches {
  private readonly refresh = new Subject<void>();
  readonly matches = signal<readonly MatchResponseDto[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  constructor() {
    const session = inject(AuthSession);
    const api = inject(MatchesApiService);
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
            map((matches) => ({
              matches: matches.filter((match) => match.candidateId === userId),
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
    this.refresh.next();
  }
}
