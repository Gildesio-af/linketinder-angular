import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { catchError, combineLatest, distinctUntilChanged, map, of, startWith, switchMap } from 'rxjs';
import { AuthSession } from '../../../../core/auth/auth-session';
import { CompanySkillsApiService } from '../../data-access/company-skills-api.service';
import { CandidateCard } from '../../../candidates/components/candidate-card/candidate-card';
import type { PublicCandidate } from '../../../candidates/models/public-candidate';
import { SkillsChart } from '../../components/skills-chart/skills-chart';
import type { SkillCount } from '../../models/skill-count';

@Component({
  selector: 'app-company-candidates',
  imports: [SkillsChart, CandidateCard],
  templateUrl: './company-candidates.html',
  styleUrl: './company-candidates.css',
})
export class CompanyCandidates {
  readonly candidates = signal<readonly PublicCandidate[]>([
    {
      id: 'demo-1',
      displayName: 'Candidato #001',
      description: 'Experiência com desenvolvimento de APIs e aplicações web.',
      skills: ['Java', 'Angular', 'SQL'],
      liked: false,
    },
  ]);

  readonly loadingCandidates = signal(false);
  readonly candidatesError = signal<string | null>(null);

  readonly pendingLikes = signal<ReadonlySet<string>>(new Set());

  readonly likeErrors = signal<Readonly<Record<string, string>>>({});

  onInterest(candidateId: string): void {
    // Etapa temporária: confirme aqui que o evento chega à página.
    // A confirmação visual de sucesso depende da resposta da API.
  }

  readonly skills = signal<readonly SkillCount[]>([]);
  readonly loadingSkills = signal(false);
  readonly skillsError = signal<string | null>(null);

  constructor() {
    const route = inject(ActivatedRoute);
    const session = inject(AuthSession);
    const api = inject(CompanySkillsApiService);

    combineLatest([
      route.paramMap.pipe(map((params) => params.get('companyId')), distinctUntilChanged()),
      toObservable(session.token),
    ]).pipe(
      switchMap(([companyId, token]) => {
        if (!companyId || !token) {
          return of({
            skills: [] as readonly SkillCount[], loading: false,
            error: !token ? 'Entre na sua conta para consultar as competências.'
              : 'Empresa não identificada na URL.',
          });
        }
        return api.load(companyId, token).pipe(
          map((skills) => ({ skills, loading: false, error: null })),
          startWith({ skills: [] as readonly SkillCount[], loading: true, error: null }),
          catchError(() => of({
            skills: [] as readonly SkillCount[], loading: false,
            error: 'Não foi possível carregar as competências. Tente novamente.',
          })),
        );
      }),
      takeUntilDestroyed(),
    ).subscribe((state) => {
      this.skills.set(state.skills);
      this.loadingSkills.set(state.loading);
      this.skillsError.set(state.error);
    });
  }
}
