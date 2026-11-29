import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormField, form, validate } from '@angular/forms/signals';
import {
  catchError,
  combineLatest,
  filter,
  finalize,
  map,
  of,
  startWith,
  Subject,
  switchMap,
  takeUntil,
} from 'rxjs';
import { SkillsApiService } from '../../data-access/skills-api.service';
import { SKILL_LEVELS, type SkillResponseDto, type SkillSelection } from '../../models/skill';

type SkillsSource =
  | { readonly kind: 'catalog' }
  | { readonly kind: 'search'; readonly name: string }
  | { readonly kind: 'created'; readonly skill: SkillResponseDto };

@Component({
  selector: 'app-skill-selector',
  imports: [FormField],
  templateUrl: './skill-selector.html',
  styleUrls: ['../../../../shared/ui/form-controls.css', './skill-selector.css'],
})
export class SkillSelector {
  readonly busyChange = output<boolean>();
  readonly token = input.required<string>();
  readonly disabled = input(false);
  readonly showSelectionHints = input(true);
  readonly lockedIds = input<ReadonlySet<string>>(new Set());
  readonly excludedIds = input<ReadonlySet<string>>(new Set());
  readonly selected = model<readonly SkillSelection[]>([]);
  readonly selectedIds = computed(() => new Set(this.selected().map((skill) => skill.skillId)));
  readonly levels = SKILL_LEVELS;
  private readonly api = inject(SkillsApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly tokenChanges = toObservable(this.token);
  private readonly refresh = new Subject<void>();
  private readonly source = signal<SkillsSource>({ kind: 'catalog' });
  readonly page = signal(0);
  readonly totalPages = signal(0);
  readonly results = signal<readonly SkillResponseDto[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly notFound = signal(false);
  readonly creating = signal(false);
  readonly createError = signal<string | null>(null);
  readonly notice = signal('');
  readonly searchModel = signal({ name: '' });
  readonly searchForm = form(this.searchModel, ({ name }) => {
    validate(name, ({ value }) =>
      value().trim() ? null : { kind: 'required', message: 'Informe o nome da competência.' },
    );
  });

  constructor() {
    combineLatest([
      this.tokenChanges,
      toObservable(this.page),
      toObservable(this.source),
      this.refresh.pipe(startWith(undefined)),
    ])
      .pipe(
        switchMap(([token, page, source]) => {
          if (source.kind === 'created') {
            return of({
              results: [source.skill],
              totalPages: 0,
              loading: false,
              error: null,
              notFound: false,
            });
          }
          const query = source.kind === 'search' ? source.name : null;
          const request =
            query === null
              ? this.api.list(page, token).pipe(
                  map((response) => ({
                    results: response.content,
                    totalPages: response.page.totalPages,
                  })),
                )
              : this.api
                  .findByName(query, token)
                  .pipe(map((skill) => ({ results: [skill], totalPages: 0 })));
          return request.pipe(
            map((result) => ({ ...result, loading: false, error: null, notFound: false })),
            startWith({
              results: [] as readonly SkillResponseDto[],
              totalPages: query === null ? this.totalPages() : 0,
              loading: true,
              error: null,
              notFound: false,
            }),
            catchError((error: unknown) =>
              of({
                results: [] as readonly SkillResponseDto[],
                totalPages: 0,
                loading: false,
                error:
                  query !== null && error instanceof HttpErrorResponse && error.status === 404
                    ? null
                    : 'Não foi possível consultar as competências. Tente novamente.',
                notFound:
                  query !== null && error instanceof HttpErrorResponse && error.status === 404,
              }),
            ),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((state) => {
        this.results.set(state.results);
        this.totalPages.set(state.totalPages);
        this.loading.set(state.loading);
        this.error.set(state.error);
        this.notFound.set(state.notFound);
      });
  }

  search(event: Event): void {
    event.preventDefault();
    if (this.disabled() || this.creating() || this.searchForm().invalid()) return;
    this.showQuery(this.searchModel().name.trim());
    this.createError.set(null);
  }

  browse(): void {
    if (this.disabled() || this.creating()) return;
    this.showQuery(null);
  }

  private showQuery(query: string | null): void {
    const current = this.source();
    const sameQuery =
      query === null
        ? current.kind === 'catalog'
        : current.kind === 'search' && current.name === query;
    if (sameQuery && this.page() === 0) this.refresh.next();
    else {
      this.source.set(query === null ? { kind: 'catalog' } : { kind: 'search', name: query });
      this.page.set(0);
    }
  }

  retry(): void {
    this.refresh.next();
  }

  changePage(page: number): void {
    if (!this.disabled() && !this.loading() && page >= 0 && page < this.totalPages())
      this.page.set(page);
  }

  add(skill: SkillResponseDto): void {
    if (this.disabled() || this.selectedIds().has(skill.id) || this.excludedIds().has(skill.id))
      return;
    this.selected.update((skills) => [
      ...skills,
      { skillId: skill.id, name: skill.name, level: '' },
    ]);
    this.notice.set(`Competência ${skill.name} selecionada. Escolha o nível.`);
  }

  remove(skillId: string): void {
    if (this.disabled() || this.lockedIds().has(skillId)) return;
    this.selected.update((skills) => skills.filter((skill) => skill.skillId !== skillId));
    this.notice.set('Competência removida da seleção.');
  }

  setLevel(skillId: string, event: Event): void {
    if (
      this.disabled() ||
      this.lockedIds().has(skillId) ||
      !(event.target instanceof HTMLSelectElement)
    )
      return;
    const value = event.target.value;
    const selectedLevel = this.levels.find((level) => level.value === value)?.value;
    if (value !== '' && !selectedLevel) return;
    const level = selectedLevel ?? '';
    this.selected.update((skills) =>
      skills.map((skill) => (skill.skillId === skillId ? { ...skill, level } : skill)),
    );
  }

  create(): void {
    const name = this.searchModel().name.trim();
    if (!name || this.creating() || this.disabled()) return;
    const token = this.token();
    this.creating.set(true);
    this.busyChange.emit(true);
    this.createError.set(null);
    this.api
      .create(name, token)
      .pipe(
        takeUntil(this.tokenChanges.pipe(filter((current) => current !== token))),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.creating.set(false);
          this.busyChange.emit(false);
        }),
      )
      .subscribe({
        next: (skill) => {
          this.add(skill);
          this.notice.set(`Competência ${skill.name} criada e selecionada. Escolha o nível.`);
          this.source.set({ kind: 'created', skill });
        },
        error: (error: unknown) =>
          this.createError.set(
            error instanceof HttpErrorResponse && error.status === 409
              ? 'Essa competência já existe. Pesquise pelo nome exato para selecioná-la.'
              : 'Não foi possível criar a competência. Tente novamente.',
          ),
      });
  }
}
