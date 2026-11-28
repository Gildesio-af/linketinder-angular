import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import {
  Subject,
  catchError,
  combineLatest,
  finalize,
  from,
  mergeMap,
  scan,
  forkJoin,
  map,
  of,
  startWith,
  switchMap,
  takeUntil,
} from 'rxjs';
import { AddressesApiService } from '../../../addresses/data-access/addresses-api.service';
import { AuthSession } from '../../../../core/auth/auth-session';
import {
  CandidateJobsApiService,
  type UserSkillResponseDto,
} from '../../../candidates/data-access/candidate-jobs-api.service';
import type { JobResponseDto } from '../../models/job-response';

@Component({
  selector: 'app-candidate-jobs',
  templateUrl: './candidate-jobs.html',
  styleUrl: './candidate-jobs.css',
})
export class CandidateJobs {
  private readonly session = inject(AuthSession);
  private readonly api = inject(CandidateJobsApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly refresh = new Subject<void>();
  private readonly contextChanged = new Subject<void>();
  readonly locations = signal<ReadonlyMap<string, string>>(new Map());
  readonly jobs = signal<readonly JobResponseDto[]>([]);
  readonly skills = signal<readonly UserSkillResponseDto[]>([]);
  readonly likedIds = signal<ReadonlySet<string>>(new Set());
  readonly pending = signal<ReadonlySet<string>>(new Set());
  readonly likeErrors = signal<Readonly<Record<string, string>>>({});
  readonly loading = signal(true);
  readonly error = signal('');
  readonly skillsError = signal('');
  readonly recommended = signal(false);
  readonly visibleJobs = computed(() => {
    const ids = new Set(this.skills().map((skill) => skill.skillId));
    return this.recommended()
      ? this.jobs().filter((job) => job.skills.some((skill) => ids.has(skill.skillId)))
      : this.jobs();
  });
  constructor() {
    const addressesApi = inject(AddressesApiService);
    combineLatest([toObservable(this.jobs), toObservable(this.session.token)])
      .pipe(
        switchMap(([jobs, token]) => {
          const empty: ReadonlyMap<string, string> = new Map();
          if (!token) return of(empty);
          const addressIds = [...new Set(jobs.map((job) => job.addressId).filter(Boolean))];
          return from(addressIds).pipe(
            mergeMap(
              (addressId) =>
                addressesApi.getById(addressId, token).pipe(
                  map((address) => ({
                    addressId,
                    label:
                      [
                        [address.city, address.state].filter(Boolean).join(' / '),
                        address.countryName,
                      ]
                        .filter(Boolean)
                        .join(' — ') || 'Localização não informada',
                  })),
                  catchError(() => of({ addressId, label: 'Localização indisponível' })),
                ),
              6,
            ),
            scan(
              (locations, result) => new Map(locations).set(result.addressId, result.label),
              empty,
            ),
            startWith(empty),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((locations) => this.locations.set(locations));
    combineLatest([toObservable(this.session.token), this.refresh.pipe(startWith(undefined))])
      .pipe(
        switchMap(([token]) => {
          this.contextChanged.next();
          this.jobs.set([]);
          this.likedIds.set(new Set());
          this.skills.set([]);
          this.likeErrors.set({});
          this.skillsError.set('');
          this.error.set('');
          const userId = this.session.payload()?.sub;
          if (!token || !userId) {
            this.loading.set(false);
            this.error.set('Entre na sua conta para consultar as vagas.');
            return of(null);
          }
          this.loading.set(true);
          return forkJoin({
            jobs: this.api.listJobs(token),
            likes: this.api.listLikes(token),
            skills: this.api.listSkills(userId, token).pipe(
              catchError(() => {
                this.skillsError.set(
                  'Não foi possível carregar suas competências. Tente recarregar.',
                );
                return of([]);
              }),
            ),
          }).pipe(
            map((data) => ({ ...data, userId })),
            catchError(() => {
              this.error.set('Não foi possível carregar as vagas e curtidas. Tente novamente.');
              return of(null);
            }),
            finalize(() => this.loading.set(false)),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((data) => {
        if (!data) return;
        this.jobs.set(data.jobs);
        this.skills.set(data.skills);
        this.likedIds.set(
          new Set(
            data.likes.filter((like) => like.candidateId === data.userId).map((like) => like.jobId),
          ),
        );
      });
  }
  reload(): void {
    if (!this.loading() && this.pending().size === 0) this.refresh.next();
  }
  toggleLike(jobId: string): void {
    const token = this.session.token();
    if (!token || this.loading() || this.pending().has(jobId)) return;
    const liked = !this.likedIds().has(jobId);
    this.pending.update((ids) => new Set([...ids, jobId]));
    this.likeErrors.update((errors) => ({ ...errors, [jobId]: '' }));
    this.api
      .setLiked(jobId, liked, token)
      .pipe(
        takeUntil(this.contextChanged),
        takeUntilDestroyed(this.destroyRef),
        finalize(() =>
          this.pending.update((ids) => {
            const next = new Set(ids);
            next.delete(jobId);
            return next;
          }),
        ),
      )
      .subscribe({
        next: () =>
          this.likedIds.update((ids) => {
            const next = new Set(ids);
            if (liked) next.add(jobId);
            else next.delete(jobId);
            return next;
          }),
        error: () =>
          this.likeErrors.update((errors) => ({
            ...errors,
            [jobId]: 'Não foi possível atualizar a curtida. Tente novamente.',
          })),
      });
  }
}
