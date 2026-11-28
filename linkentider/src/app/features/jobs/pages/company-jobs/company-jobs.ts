import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FieldState, FormField, form, maxLength, required, validate } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import {
  catchError,
  combineLatest,
  concatMap,
  from,
  tap,
  finalize,
  map,
  of,
  startWith,
  Subject,
  switchMap,
  takeUntil,
} from 'rxjs';
import { AuthSession } from '../../../../core/auth/auth-session';
import { AddressCreate } from '../../../addresses/components/address-create/address-create';
import { AddressesApiService } from '../../../addresses/data-access/addresses-api.service';
import { summarizeAddress, type AddressResponseDto } from '../../../addresses/models/address';
import { SkillSelector } from '../../../skills/components/skill-selector/skill-selector';
import type { SkillSelection, SkillAssociationCreateDto } from '../../../skills/models/skill';
import { JobSkillsApiService } from '../../data-access/job-skills-api.service';
import { JobsApiService } from '../../data-access/jobs-api.service';
import type { JobResponseDto } from '../../models/job-response';
import type { JobUpdateDto } from '../../models/job-update';

@Component({
  selector: 'app-company-jobs',
  imports: [RouterLink, FormField, AddressCreate, SkillSelector],
  templateUrl: './company-jobs.html',
  styleUrls: ['../../../../shared/ui/form-controls.css', './company-jobs.css'],
})
export class CompanyJobs {
  readonly session = inject(AuthSession);
  private readonly skillsApi = inject(JobSkillsApiService);
  private readonly api = inject(JobsApiService);
  private readonly addressesApi = inject(AddressesApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly editorHeading = viewChild<ElementRef<HTMLHeadingElement>>('editorHeading');
  private readonly listHeading = viewChild<ElementRef<HTMLHeadingElement>>('listHeading');
  private readonly refresh = new Subject<void>();
  private readonly contextChanged = new Subject<void>();
  readonly jobs = signal<readonly JobResponseDto[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly notice = signal('');
  readonly editing = signal<JobResponseDto | null>(null);
  readonly deleting = signal<string | null>(null);
  readonly busy = signal(false);
  readonly selectedSkills = signal<readonly SkillSelection[]>([]);
  readonly creatingSkill = signal(false);
  readonly skillsError = signal<string | null>(null);
  readonly skillsNotice = signal('');
  readonly associatedIds = computed(
    () => new Set(this.editing()?.skills.map((skill) => skill.skillId) ?? []),
  );
  readonly invalidLevels = computed(() => this.selectedSkills().some((skill) => !skill.level));
  readonly actionError = signal<string | null>(null);
  readonly addresses = signal<readonly AddressResponseDto[]>([]);
  readonly loadingAddresses = signal(false);
  readonly addressError = signal<string | null>(null);
  readonly showAddressForm = signal(false);
  readonly draft = signal<JobUpdateDto>({ name: '', description: '', addressId: '' });
  readonly details = form(this.draft, ({ name, description, addressId }) => {
    validate(name, ({ value }) =>
      value().trim() ? null : { kind: 'required', message: 'Informe o nome da vaga.' },
    );
    maxLength(name, 100, { message: 'Use no máximo 100 caracteres.' });
    validate(description, ({ value }) =>
      value().trim() ? null : { kind: 'required', message: 'Informe a descrição da vaga.' },
    );
    required(addressId, { message: 'Selecione um endereço.' });
  });
  readonly summarizeAddress = summarizeAddress;

  constructor() {
    combineLatest([
      toObservable(this.session.token),
      toObservable(this.session.companyId),
      this.refresh.pipe(startWith(undefined)),
    ])
      .pipe(
        switchMap(([token, companyId]) => {
          this.contextChanged.next();
          this.editing.set(null);
          this.deleting.set(null);
          this.actionError.set(null);
          if (!token || !companyId)
            return of({
              jobs: [] as readonly JobResponseDto[],
              loading: false,
              error: 'Entre com uma conta de empresa para ver suas vagas.',
            });
          return this.api.listByCompany(companyId, token).pipe(
            map((jobs) => ({ jobs, loading: false, error: null })),
            startWith({ jobs: [] as readonly JobResponseDto[], loading: true, error: null }),
            catchError(() =>
              of({
                jobs: [] as readonly JobResponseDto[],
                loading: false,
                error: 'Não foi possível carregar suas vagas.',
              }),
            ),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((state) => {
        this.jobs.set(state.jobs);
        this.loading.set(state.loading);
        this.error.set(state.error);
      });
  }

  retry(): void {
    this.refresh.next();
  }
  fieldError(field: FieldState<string>): string | undefined {
    return field.touched() ? field.errors()[0]?.message : undefined;
  }

  edit(job: JobResponseDto): void {
    if (this.busy() || this.creatingSkill()) return;
    this.contextChanged.next();
    this.selectedSkills.set([]);
    this.skillsError.set(null);
    this.skillsNotice.set('');
    this.editing.set(job);
    this.deleting.set(null);
    this.actionError.set(null);
    this.showAddressForm.set(false);
    this.details().reset({
      name: job.name,
      description: job.description,
      addressId: job.addressId,
    });
    this.loadAddresses();
    afterNextRender(() => this.editorHeading()?.nativeElement.focus(), { injector: this.injector });
  }

  loadAddresses(): void {
    const token = this.session.token();
    const companyId = this.session.companyId();
    if (!token || !companyId || this.loadingAddresses()) return;
    this.loadingAddresses.set(true);
    this.addressError.set(null);
    this.addresses.set([]);
    this.addressesApi
      .listByUser(companyId, token)
      .pipe(
        takeUntil(this.contextChanged),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingAddresses.set(false)),
      )
      .subscribe({
        next: (addresses) => this.addresses.set(addresses),
        error: () => this.addressError.set('Não foi possível carregar os endereços.'),
      });
  }

  hasCurrentAddress(): boolean {
    return this.addresses().some((address) => address.id === this.editing()?.addressId);
  }

  addressCreated(address: AddressResponseDto): void {
    this.addresses.update((addresses) => [
      ...addresses.filter((item) => item.id !== address.id),
      address,
    ]);
    this.details.addressId().value.set(address.id);
    this.showAddressForm.set(false);
  }

  cancel(): void {
    if (this.busy() || this.creatingSkill()) return;
    this.contextChanged.next();
    this.editing.set(null);
    this.deleting.set(null);
    this.actionError.set(null);
    this.showAddressForm.set(false);
    afterNextRender(() => this.listHeading()?.nativeElement.focus(), { injector: this.injector });
  }

  confirmDelete(job: JobResponseDto): void {
    if (this.busy() || this.creatingSkill()) return;
    this.cancel();
    this.deleting.set(job.id);
  }

  save(event: Event): void {
    event.preventDefault();
    const job = this.editing();
    const token = this.session.token();
    if (
      !job ||
      !token ||
      this.busy() ||
      this.creatingSkill() ||
      this.details().invalid() ||
      this.showAddressForm() ||
      this.loadingAddresses()
    )
      return;
    const value = this.draft();
    if (
      value.addressId !== job.addressId &&
      !this.addresses().some((address) => address.id === value.addressId)
    )
      return;
    const request = { ...value, name: value.name.trim(), description: value.description.trim() };
    this.busy.set(true);
    this.actionError.set(null);
    this.notice.set('');
    this.api
      .update(job.id, request, token)
      .pipe(
        takeUntil(this.contextChanged),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        next: () => {
          this.jobs.update((jobs) =>
            jobs.map((item) => (item.id === job.id ? { ...item, ...request } : item)),
          );
          this.busy.set(false);
          this.cancel();
          this.notice.set('Vaga atualizada com sucesso.');
        },
        error: () => this.actionError.set('Não foi possível atualizar a vaga. Tente novamente.'),
      });
  }

  saveSkills(): void {
    const job = this.editing();
    const token = this.session.token();
    if (!job || !token || this.busy() || this.creatingSkill() || this.invalidLevels()) return;
    const requests: readonly SkillAssociationCreateDto[] = this.selectedSkills().flatMap((skill) =>
      skill.level && !this.associatedIds().has(skill.skillId)
        ? [{ skillId: skill.skillId, level: skill.level }]
        : [],
    );
    if (!requests.length) return;
    const selection = this.selectedSkills();
    this.busy.set(true);
    this.skillsError.set(null);
    this.skillsNotice.set('');
    from(requests)
      .pipe(
        concatMap((request) =>
          this.skillsApi.associate(job.id, request, token).pipe(
            tap(() => {
              const skill = selection.find((item) => item.skillId === request.skillId);
              if (!skill) return;
              this.updateJobSkills(job.id, (skills) => [
                ...skills,
                { skillId: skill.skillId, skillName: skill.name, level: request.level },
              ]);
              this.selectedSkills.update((skills) =>
                skills.filter((item) => item.skillId !== request.skillId),
              );
              this.skillsNotice.set('Competência adicionada com sucesso.');
            }),
          ),
        ),
        takeUntil(this.contextChanged),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        error: () =>
          this.skillsError.set(
            'Não foi possível adicionar todas as competências. As já confirmadas foram mantidas; tente novamente para salvar as restantes.',
          ),
      });
  }

  removeSkill(skillId: string): void {
    const job = this.editing();
    const token = this.session.token();
    if (!job || !token || this.busy() || this.creatingSkill() || !this.associatedIds().has(skillId))
      return;
    this.busy.set(true);
    this.skillsError.set(null);
    this.skillsNotice.set('');
    this.skillsApi
      .remove(job.id, skillId, token)
      .pipe(
        takeUntil(this.contextChanged),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        next: () => {
          this.updateJobSkills(job.id, (skills) =>
            skills.filter((skill) => skill.skillId !== skillId),
          );
          this.skillsNotice.set('Competência removida da vaga.');
        },
        error: () =>
          this.skillsError.set('Não foi possível remover a competência. Tente novamente.'),
      });
  }

  private updateJobSkills(
    jobId: string,
    update: (skills: JobResponseDto['skills']) => JobResponseDto['skills'],
  ): void {
    this.jobs.update((jobs) =>
      jobs.map((job) => (job.id === jobId ? { ...job, skills: update(job.skills) } : job)),
    );
    this.editing.update((job) =>
      job?.id === jobId ? { ...job, skills: update(job.skills) } : job,
    );
  }

  remove(job: JobResponseDto): void {
    const token = this.session.token();
    if (!token || this.busy() || this.deleting() !== job.id) return;
    this.busy.set(true);
    this.actionError.set(null);
    this.notice.set('');
    this.api
      .delete(job.id, token)
      .pipe(
        takeUntil(this.contextChanged),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        next: () => {
          this.jobs.update((jobs) => jobs.filter((item) => item.id !== job.id));
          this.busy.set(false);
          this.cancel();
          this.notice.set('Vaga excluída com sucesso.');
        },
        error: () => this.actionError.set('Não foi possível excluir a vaga. Tente novamente.'),
      });
  }
}
