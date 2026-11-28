import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import {
  catchError,
  combineLatest,
  distinctUntilChanged,
  finalize,
  forkJoin,
  map,
  of,
  startWith,
  Subject,
  switchMap,
  takeUntil,
  tap,
} from 'rxjs';
import { AuthSession } from '../../../../core/auth/auth-session';
import { CompanySkillsApiService } from '../../data-access/company-skills-api.service';
import { CandidateCard } from '../../../candidates/components/candidate-card/candidate-card';
import type { PublicCandidate } from '../../../candidates/models/public-candidate';
import { SkillsChart } from '../../components/skills-chart/skills-chart';
import type { SkillCount } from '../../models/skill-count';
import { CandidatesApi } from '../../../candidates/data-access/candidates-api';
import { CompanyLikesApiService } from '../../data-access/company-likes-api.service';

@Component({
  selector: 'app-company-candidates',
  imports: [SkillsChart, CandidateCard],
  templateUrl: './company-candidates.html',
  styleUrl: './company-candidates.css',
})
export class CompanyCandidates {
  private readonly session = inject(AuthSession);
  private readonly likesApi = inject(CompanyLikesApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly refresh = new Subject<void>();
  private readonly contextChanged = new Subject<void>();
  readonly page = signal(0);
  readonly totalPages = signal(0);
  readonly candidates = signal<readonly PublicCandidate[]>([]);
  readonly loadingCandidates = signal(true);
  readonly candidatesError = signal<string | null>(null);
  readonly pendingLikes = signal<ReadonlySet<string>>(new Set());
  readonly likeErrors = signal<Readonly<Record<string, string>>>({});

  changePage(page: number): void {
    if (
      this.loadingCandidates() ||
      this.pendingLikes().size > 0 ||
      page < 0 ||
      page >= this.totalPages()
    )
      return;
    this.page.set(page);
  }

  reloadCandidates(): void {
    if (!this.loadingCandidates() && this.pendingLikes().size === 0) this.refresh.next();
  }

  onInterest(candidateId: string): void {
    const token = this.session.token();
    const candidate = this.candidates().find((item) => item.id === candidateId);
    if (!token || !candidate || this.loadingCandidates() || this.pendingLikes().has(candidateId))
      return;

    this.pendingLikes.update((pending) => new Set([...pending, candidateId]));
    this.likeErrors.update((errors) => {
      const next = { ...errors };
      delete next[candidateId];
      return next;
    });
    const request = candidate.liked
      ? this.likesApi.dislike(candidateId, token)
      : this.likesApi.like(candidateId, token);
    request
      .pipe(
        takeUntil(this.contextChanged),
        takeUntilDestroyed(this.destroyRef),
        finalize(() =>
          this.pendingLikes.update((pending) => {
            const next = new Set(pending);
            next.delete(candidateId);
            return next;
          }),
        ),
      )
      .subscribe({
        next: () =>
          this.candidates.update((candidates) =>
            candidates.map((item) =>
              item.id === candidateId ? { ...item, liked: !candidate.liked } : item,
            ),
          ),
        error: () =>
          this.likeErrors.update((errors) => ({
            ...errors,
            [candidateId]: candidate.liked
              ? 'Não foi possível remover o interesse. Tente novamente.'
              : 'Não foi possível enviar o interesse. Tente novamente.',
          })),
      });
  }

  readonly skills = signal<readonly SkillCount[]>([]);
  readonly loadingSkills = signal(false);
  readonly skillsError = signal<string | null>(null);

  constructor() {
    const route = inject(ActivatedRoute);
    const session = inject(AuthSession);
    const api = inject(CompanySkillsApiService);

    const candidatesApi = inject(CandidatesApi);
    combineLatest([
      toObservable(session.token),
      toObservable(this.page),
      this.refresh.pipe(startWith(undefined)),
    ])
      .pipe(
        tap(() => {
          this.contextChanged.next();
          this.likeErrors.set({});
        }),
        switchMap(([token, page]) => {
          if (!token)
            return of({
              candidates: [] as readonly PublicCandidate[],
              totalPages: 0,
              loading: false,
              error: 'Entre na sua conta para consultar os candidatos.',
            });
          return forkJoin({
            candidates: candidatesApi.list(page, token),
            likes: this.likesApi.list(token),
          }).pipe(
            map(({ candidates: response, likes }) => {
              const likedIds = new Set(likes.map((like) => like.candidateId));
              const candidates: readonly PublicCandidate[] = response.content.map(
                (candidate, index) => ({
                  id: candidate.id,
                  displayName: `Candidato #${String(response.page.number * response.page.size + index + 1).padStart(3, '0')}`,
                  description: candidate.description,
                  skills: candidate.skills.map((skill) => skill.skillName),
                  locations: [
                    ...new Set(
                      candidate.addresses
                        .map((address) =>
                          [address.state, address.countryName].filter(Boolean).join(' — '),
                        )
                        .filter(Boolean),
                    ),
                  ],
                  liked: likedIds.has(candidate.id),
                }),
              );
              return {
                candidates,
                totalPages: response.page.totalPages,
                loading: false,
                error: null,
              };
            }),
            startWith({
              candidates: [] as readonly PublicCandidate[],
              totalPages: this.totalPages(),
              loading: true,
              error: null,
            }),
            catchError(() =>
              of({
                candidates: [] as readonly PublicCandidate[],
                totalPages: 0,
                loading: false,
                error:
                  'Não foi possível carregar os candidatos e seus interesses. Tente novamente.',
              }),
            ),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((state) => {
        this.candidates.set(state.candidates);
        this.totalPages.set(state.totalPages);
        this.loadingCandidates.set(state.loading);
        this.candidatesError.set(state.error);
      });

    combineLatest([
      route.paramMap.pipe(
        map((params) => params.get('companyId')),
        distinctUntilChanged(),
      ),
      toObservable(session.token),
    ])
      .pipe(
        switchMap(([companyId, token]) => {
          if (!companyId || !token) {
            return of({
              skills: [] as readonly SkillCount[],
              loading: false,
              error: !token
                ? 'Entre na sua conta para consultar as competências.'
                : 'Empresa não identificada na URL.',
            });
          }
          return api.load(companyId, token).pipe(
            map((skills) => ({ skills, loading: false, error: null })),
            startWith({ skills: [] as readonly SkillCount[], loading: true, error: null }),
            catchError(() =>
              of({
                skills: [] as readonly SkillCount[],
                loading: false,
                error: 'Não foi possível carregar as competências. Tente novamente.',
              }),
            ),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((state) => {
        this.skills.set(state.skills);
        this.loadingSkills.set(state.loading);
        this.skillsError.set(state.error);
      });
  }
}
