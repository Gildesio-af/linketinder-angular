import { DatePipe, NgOptimizedImage } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import {
  FieldState,
  FormField,
  form,
  email,
  maxLength,
  required,
  validate,
} from '@angular/forms/signals';
import {
  Subject,
  catchError,
  combineLatest,
  finalize,
  forkJoin,
  of,
  startWith,
  switchMap,
  takeUntil,
} from 'rxjs';
import { SkillSelector } from '../../../skills/components/skill-selector/skill-selector';
import { SKILL_LEVELS } from '../../../skills/models/skill';
import type { SkillSelection, SkillAssociationCreateDto } from '../../../skills/models/skill';
import { CandidateSkillsApiService } from '../../data-access/candidate-skills-api.service';
import { AuthSession } from '../../../../core/auth/auth-session';
import { AddressCreate } from '../../../addresses/components/address-create/address-create';
import { AddressesApiService } from '../../../addresses/data-access/addresses-api.service';
import { summarizeAddress, type AddressResponseDto } from '../../../addresses/models/address';
import { CandidatesApi } from '../../data-access/candidates-api';
import type { CandidateResponseDto } from '../../models/candidate-response';
import type { CandidateUpdateDto } from '../../models/candidate-update';

@Component({
  selector: 'app-candidate-profile',
  imports: [DatePipe, NgOptimizedImage, FormField, AddressCreate, SkillSelector],
  templateUrl: './candidate-profile.html',
  styleUrl: './candidate-profile.css',
})
export class CandidateProfile {
  skillLevelLabel(level: string): string {
    return SKILL_LEVELS.find((item) => item.value === level)?.label ?? 'Nível não informado';
  }
  readonly session = inject(AuthSession);
  private readonly skillsApi = inject(CandidateSkillsApiService);
  readonly selectedSkills = signal<readonly SkillSelection[]>([]);
  readonly creatingSkill = signal(false);
  readonly savingSkills = signal(false);
  readonly skillsError = signal('');
  readonly skillsNotice = signal('');
  readonly associatedSkillIds = computed(
    () => new Set(this.profile()?.skills.map((skill) => skill.skillId) ?? []),
  );
  readonly invalidSkillLevels = computed(() => this.selectedSkills().some((skill) => !skill.level));
  private readonly api = inject(CandidatesApi);
  private readonly addressesApi = inject(AddressesApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly refresh = new Subject<void>();
  private readonly contextChanged = new Subject<void>();
  readonly candidateId = computed(() =>
    this.session.payload()?.role === 'ROLE_CANDIDATE' ? this.session.payload()?.sub : null,
  );
  readonly profile = signal<CandidateResponseDto | null>(null);
  readonly addresses = signal<readonly AddressResponseDto[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly editing = signal(false);
  readonly error = signal('');
  readonly saveError = signal('');
  readonly addressError = signal('');
  readonly notice = signal('');
  readonly showingAddressForm = signal(false);
  readonly editingAddress = signal<AddressResponseDto | null>(null);
  readonly summarizeAddress = summarizeAddress;
  readonly draft = signal({
    name: '',
    lastName: '',
    email: '',
    description: '',
    birthDate: '',
    cpf: '',
  });
  readonly details = form(
    this.draft,
    ({ name, lastName, email: emailField, description, birthDate, cpf }) => {
      for (const field of [name, lastName, description])
        validate(field, ({ value }) =>
          value().trim()
            ? null
            : { kind: 'blank', message: 'Este campo não pode ficar em branco.' },
        );
      maxLength(name, 100);
      maxLength(lastName, 100);
      required(emailField, { message: 'Informe seu e-mail.' });
      email(emailField, { message: 'Informe um e-mail válido.' });
      maxLength(emailField, 100);
      maxLength(cpf, 14, { message: 'Use no máximo 14 caracteres.' });
      validate(cpf, ({ value }) =>
        value() && !value().trim()
          ? { kind: 'blank', message: 'O CPF não pode conter apenas espaços.' }
          : null,
      );
      required(birthDate, { message: 'Informe sua data de nascimento.' });
      validate(birthDate, ({ value }) => {
        if (!value()) return null;
        const date = new Date(value() + 'T00:00:00');
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        return !Number.isNaN(date.getTime()) && date < today
          ? null
          : { kind: 'past', message: 'A data de nascimento deve estar no passado.' };
      });
    },
  );
  readonly fields = [
    { key: 'name', label: 'Nome', type: 'text', autocomplete: 'given-name' },
    { key: 'lastName', label: 'Sobrenome', type: 'text', autocomplete: 'family-name' },
    { key: 'email', label: 'E-mail', type: 'email', autocomplete: 'email' },
    { key: 'birthDate', label: 'Data de nascimento', type: 'date', autocomplete: 'bday' },
    { key: 'cpf', label: 'CPF (preencha somente para alterar)', type: 'text', autocomplete: 'off' },
  ] as const;

  constructor() {
    combineLatest([toObservable(this.session.token), this.refresh.pipe(startWith(undefined))])
      .pipe(
        switchMap(([token]) => {
          this.contextChanged.next();
          this.selectedSkills.set([]);
          this.skillsError.set('');
          this.skillsNotice.set('');
          this.profile.set(null);
          this.addresses.set([]);
          this.error.set('');
          this.addressError.set('');
          this.editing.set(false);
          this.notice.set('');
          this.showingAddressForm.set(false);
          this.editingAddress.set(null);
          this.details().reset({
            name: '',
            lastName: '',
            email: '',
            description: '',
            birthDate: '',
            cpf: '',
          });
          const id = this.candidateId();
          if (!token || !id) {
            this.loading.set(false);
            this.error.set('Entre com uma conta de candidato para acessar seu perfil.');
            return of(null);
          }
          this.loading.set(true);
          return forkJoin({
            profile: this.api.getById(id, token),
            addresses: this.addressesApi.listByUser(id, token).pipe(
              catchError(() => {
                this.addressError.set('Não foi possível carregar os endereços.');
                return of([]);
              }),
            ),
          }).pipe(
            catchError(() => {
              this.error.set('Não foi possível carregar seu perfil.');
              return of(null);
            }),
            finalize(() => this.loading.set(false)),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((data) => {
        if (data) {
          this.profile.set(data.profile);
          this.addresses.set(data.addresses);
          this.resetDraft(data.profile);
        }
      });
  }
  load(): void {
    if (!this.loading() && !this.saving() && !this.savingSkills() && !this.creatingSkill())
      this.refresh.next();
  }
  private resetDraft(profile: CandidateResponseDto): void {
    this.details().reset({
      name: profile.name,
      lastName: profile.lastName,
      email: profile.email,
      description: profile.description,
      birthDate: profile.birthDate,
      cpf: '',
    });
  }
  fieldError(field: FieldState<string>): string | undefined {
    return field.touched() ? field.errors()[0]?.message : undefined;
  }
  beginEdit(): void {
    this.editing.set(true);
    this.saveError.set('');
    this.notice.set('');
  }
  cancelEdit(): void {
    const profile = this.profile();
    if (profile) this.resetDraft(profile);
    this.editing.set(false);
    this.saveError.set('');
  }
  save(event: Event): void {
    event.preventDefault();
    const token = this.session.token();
    if (
      !token ||
      this.saving() ||
      this.savingSkills() ||
      this.creatingSkill() ||
      this.details().invalid()
    )
      return;
    const value = this.draft();
    const request: CandidateUpdateDto = {
      name: value.name.trim(),
      lastName: value.lastName.trim(),
      email: value.email.trim(),
      description: value.description.trim(),
      birthDate: value.birthDate,
      ...(value.cpf.trim() ? { cpf: value.cpf.trim() } : {}),
    };
    this.saving.set(true);
    this.saveError.set('');
    this.notice.set('');
    this.api
      .updateProfile(request, token)
      .pipe(
        takeUntil(this.contextChanged),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (profile) => {
          this.profile.set(profile);
          this.resetDraft(profile);
          this.editing.set(false);
          this.notice.set('Dados atualizados com sucesso.');
        },
        error: () =>
          this.saveError.set(
            'Não foi possível atualizar seus dados. Confira as informações e tente novamente.',
          ),
      });
  }
  saveSkills(): void {
    const token = this.session.token();
    const selected = this.selectedSkills();
    if (
      !token ||
      !this.profile() ||
      this.loading() ||
      this.saving() ||
      this.savingSkills() ||
      this.creatingSkill() ||
      selected.length === 0 ||
      this.invalidSkillLevels()
    )
      return;
    const request: SkillAssociationCreateDto[] = [];
    for (const skill of selected) {
      if (skill.level && !this.associatedSkillIds().has(skill.skillId))
        request.push({ skillId: skill.skillId, level: skill.level });
    }
    if (request.length === 0) return;
    this.savingSkills.set(true);
    this.skillsError.set('');
    this.skillsNotice.set('');
    this.skillsApi
      .associateBatch(request, token)
      .pipe(
        takeUntil(this.contextChanged),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.savingSkills.set(false)),
      )
      .subscribe({
        next: () => {
          this.profile.update((profile) =>
            profile
              ? {
                  ...profile,
                  skills: [
                    ...profile.skills,
                    ...request.map((skill) => ({
                      ...skill,
                      skillName:
                        selected.find((item) => item.skillId === skill.skillId)?.name ?? '',
                    })),
                  ],
                }
              : profile,
          );
          this.selectedSkills.set([]);
          this.skillsNotice.set('Competências salvas com sucesso.');
        },
        error: () =>
          this.skillsError.set(
            'Não foi possível salvar as competências. Sua seleção foi mantida para tentar novamente.',
          ),
      });
  }
  newAddress(): void {
    this.editingAddress.set(null);
    this.showingAddressForm.set(true);
  }
  editAddress(address: AddressResponseDto): void {
    this.editingAddress.set(address);
    this.showingAddressForm.set(true);
  }
  addressSaved(address: AddressResponseDto): void {
    this.addresses.update((items) => [...items.filter((item) => item.id !== address.id), address]);
    this.showingAddressForm.set(false);
    this.editingAddress.set(null);
    this.notice.set('Endereço salvo com sucesso.');
  }
}
