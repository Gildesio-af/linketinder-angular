import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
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
  finalize,
  from,
  map,
  of,
  startWith,
  Subject,
  switchMap,
  takeUntil,
  tap,
} from 'rxjs';
import { AuthSession } from '../../../../core/auth/auth-session';
import { AddressCreate } from '../../../addresses/components/address-create/address-create';
import { AddressesApiService } from '../../../addresses/data-access/addresses-api.service';
import { summarizeAddress, type AddressResponseDto } from '../../../addresses/models/address';
import { SkillSelector } from '../../../skills/components/skill-selector/skill-selector';
import type { SkillAssociationCreateDto, SkillSelection } from '../../../skills/models/skill';
import { JobsApiService } from '../../data-access/jobs-api.service';
import { JobSkillsApiService } from '../../data-access/job-skills-api.service';
import type { JobCreateDto } from '../../models/job-create';
import type { JobResponseDto } from '../../models/job-response';

@Component({
  selector: 'app-job-create',
  imports: [FormField, RouterLink, AddressCreate, SkillSelector],
  templateUrl: './job-create.html',
  styleUrls: ['../../../../shared/ui/form-controls.css', './job-create.css'],
})
export class JobCreate {
  readonly session = inject(AuthSession);
  private readonly jobsApi = inject(JobsApiService);
  private readonly skillsApi = inject(JobSkillsApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly heading = viewChild<ElementRef<HTMLHeadingElement>>('stepHeading');
  private readonly contextChanged = new Subject<void>();
  private readonly refresh = new Subject<void>();
  private loadedCompanyId: string | null = null;
  readonly draft = signal<JobCreateDto>({ name: '', description: '', addressId: '' });
  readonly details = form(this.draft, ({ name, description, addressId }) => {
    validate(name, ({ value }) =>
      value().trim() ? null : { kind: 'required', message: 'Informe o nome da vaga.' },
    );
    maxLength(name, 100, { message: 'O nome deve ter no máximo 100 caracteres.' });
    validate(description, ({ value }) =>
      value().trim() ? null : { kind: 'required', message: 'Informe a descrição da vaga.' },
    );
    required(addressId, { message: 'Selecione ou crie um endereço.' });
  });
  readonly addresses = signal<readonly AddressResponseDto[]>([]);
  readonly addressOptions = computed(() =>
    this.addresses().map((address) => ({ id: address.id, label: summarizeAddress(address) })),
  );
  readonly loadingAddresses = signal(true);
  readonly addressesError = signal<string | null>(null);
  readonly showAddressForm = signal(false);
  readonly savingJob = signal(false);
  readonly jobError = signal<string | null>(null);
  readonly createdJob = signal<JobResponseDto | null>(null);
  readonly selectedSkills = signal<readonly SkillSelection[]>([]);
  readonly savedSkillIds = signal<ReadonlySet<string>>(new Set());
  readonly savingSkills = signal(false);
  readonly creatingSkill = signal(false);
  readonly skillsError = signal<string | null>(null);
  readonly completed = signal(false);
  readonly invalidLevels = computed(() => this.selectedSkills().some((skill) => !skill.level));

  constructor() {
    const addressesApi = inject(AddressesApiService);
    combineLatest([
      toObservable(this.session.token),
      toObservable(this.session.companyId),
      this.refresh.pipe(startWith(undefined)),
    ])
      .pipe(
        tap(([token, companyId]) => {
          this.contextChanged.next();
          if (!token || companyId !== this.loadedCompanyId) {
            this.reset();
            this.loadedCompanyId = token ? companyId : null;
          }
        }),
        switchMap(([token, companyId]) => {
          if (!token || !companyId)
            return of({
              addresses: [] as readonly AddressResponseDto[],
              loading: false,
              error: 'Entre com uma conta de empresa para criar uma vaga.',
            });
          return addressesApi.listByUser(companyId, token).pipe(
            map((addresses) => ({ addresses, loading: false, error: null })),
            startWith({
              addresses: [] as readonly AddressResponseDto[],
              loading: true,
              error: null,
            }),
            catchError(() =>
              of({
                addresses: [] as readonly AddressResponseDto[],
                loading: false,
                error: 'Não foi possível carregar os endereços da empresa.',
              }),
            ),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((state) => {
        this.addresses.set(state.addresses);
        this.loadingAddresses.set(state.loading);
        this.addressesError.set(state.error);
      });
  }

  retryAddresses(): void {
    if (!this.savingJob()) this.refresh.next();
  }

  fieldError(field: FieldState<string>): string | undefined {
    return field.touched() ? field.errors()[0]?.message : undefined;
  }

  addressCreated(address: AddressResponseDto): void {
    this.addresses.update((addresses) => [
      ...addresses.filter((item) => item.id !== address.id),
      address,
    ]);
    this.addressesError.set(null);
    this.details.addressId().value.set(address.id);
    this.showAddressForm.set(false);
  }

  saveJob(event: Event): void {
    event.preventDefault();
    const token = this.session.token();
    if (
      !token ||
      !this.session.companyId() ||
      this.details().invalid() ||
      this.savingJob() ||
      this.createdJob() ||
      this.showAddressForm()
    )
      return;
    const value = this.draft();
    if (!this.addresses().some((address) => address.id === value.addressId)) return;
    this.savingJob.set(true);
    this.jobError.set(null);
    this.jobsApi
      .create(
        {
          name: value.name.trim(),
          description: value.description.trim(),
          addressId: value.addressId,
        },
        token,
      )
      .pipe(
        takeUntil(this.contextChanged),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.savingJob.set(false)),
      )
      .subscribe({
        next: (job) => {
          this.createdJob.set(job);
          this.focusHeading();
        },
        error: () =>
          this.jobError.set('Não foi possível avançar. Confira os dados e tente novamente.'),
      });
  }

  finish(): void {
    const token = this.session.token();
    const job = this.createdJob();
    if (
      !token ||
      !job ||
      this.savingSkills() ||
      this.creatingSkill() ||
      this.invalidLevels() ||
      this.completed()
    )
      return;
    const requests: readonly SkillAssociationCreateDto[] = this.selectedSkills().flatMap((skill) =>
      skill.level && !this.savedSkillIds().has(skill.skillId)
        ? [{ skillId: skill.skillId, level: skill.level }]
        : [],
    );
    this.savingSkills.set(true);
    this.skillsError.set(null);
    from(requests)
      .pipe(
        concatMap((request) =>
          this.skillsApi
            .associate(job.id, request, token)
            .pipe(
              tap(() => this.savedSkillIds.update((ids) => new Set([...ids, request.skillId]))),
            ),
        ),
        takeUntil(this.contextChanged),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.savingSkills.set(false)),
      )
      .subscribe({
        complete: () => {
          // Cancellation also completes the stream; only finish when every requested skill was confirmed.
          if (
            this.session.token() === token &&
            this.createdJob()?.id === job.id &&
            requests.every((request) => this.savedSkillIds().has(request.skillId))
          ) {
            this.completed.set(true);
            this.focusHeading();
          }
        },
        error: () =>
          this.skillsError.set(
            'Não foi possível concluir o cadastro. Tente novamente.',
          ),
      });
  }

  newJob(): void {
    this.reset();
    this.focusHeading();
  }

  private reset(): void {
    this.details().reset({ name: '', description: '', addressId: '' });
    this.createdJob.set(null);
    this.selectedSkills.set([]);
    this.savedSkillIds.set(new Set());
    this.completed.set(false);
    this.showAddressForm.set(false);
    this.jobError.set(null);
    this.skillsError.set(null);
    this.creatingSkill.set(false);
  }

  private focusHeading(): void {
    afterNextRender(() => this.heading()?.nativeElement.focus(), { injector: this.injector });
  }
}
