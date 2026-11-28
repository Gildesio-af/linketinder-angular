import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FieldState,
  FormField,
  email,
  form,
  maxLength,
  required,
  validate,
} from '@angular/forms/signals';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthSession } from '../../../../core/auth/auth-session';
import { AddressCreate } from '../../../addresses/components/address-create/address-create';
import type { AddressResponseDto } from '../../../addresses/models/address';
import { CompaniesApiService } from '../../data-access/companies-api.service';
import type { CompanyResponseDto, CompanyUpdateDto } from '../../models/company-profile';

@Component({
  selector: 'app-company-profile',
  imports: [FormField, AddressCreate],
  templateUrl: './company-profile.html',
  styleUrl: './company-profile.css',
})
export class CompanyProfile {
  readonly session = inject(AuthSession);
  private readonly api = inject(CompaniesApiService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly heading = viewChild<ElementRef<HTMLHeadingElement>>('heading');
  readonly profile = signal<CompanyResponseDto | null>(null);
  readonly draft = signal<CompanyUpdateDto>({ name: '', email: '', description: '', cnpj: '' });
  readonly details = form(this.draft, ({ name, email: emailField, description, cnpj }) => {
    validate(name, ({ value }) =>
      value().trim() ? null : { kind: 'required', message: 'Informe o nome da empresa.' },
    );
    maxLength(name, 100, { message: 'Use no máximo 100 caracteres.' });
    validate(emailField, ({ value }) =>
      value().trim() ? null : { kind: 'required', message: 'Informe o e-mail.' },
    );
    email(emailField, { message: 'Informe um e-mail válido.' });
    maxLength(emailField, 100, { message: 'Use no máximo 100 caracteres.' });
    validate(description, ({ value }) =>
      value().trim() ? null : { kind: 'required', message: 'Informe a descrição da empresa.' },
    );
    validate(cnpj, ({ value }) =>
      value().trim() ? null : { kind: 'required', message: 'Informe o CNPJ.' },
    );
    maxLength(cnpj, 18, { message: 'Use no máximo 18 caracteres.' });
  });
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly deleting = signal(false);
  readonly editing = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal('');
  readonly editingAddress = signal<AddressResponseDto | null>(null);
  readonly showingAddressForm = signal(false);

  constructor() {
    this.load();
  }

  load(): void {
    const token = this.session.token();
    const companyId = this.session.companyId();
    if (!token || !companyId) {
      this.loading.set(false);
      this.error.set('Entre com uma conta de empresa para acessar seu perfil.');
      return;
    }
    this.loading.set(true);
    this.api
      .getProfile(companyId, token)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (profile) => {
          this.profile.set(profile);
          this.setDraft(profile);
          this.error.set(null);
        },
        error: () => this.error.set('Não foi possível carregar os dados da empresa.'),
      });
  }

  setDraft(profile: CompanyResponseDto): void {
    this.draft.set({
      name: profile.name,
      email: profile.email,
      description: profile.description,
      cnpj: profile.cnpj,
    });
    this.details().reset(this.draft());
  }

  fieldError(field: FieldState<string>): string | undefined {
    return field.touched() ? field.errors()[0]?.message : undefined;
  }

  beginEdit(): void {
    this.editing.set(true);
    this.notice.set('');
    afterNextRender(() => this.heading()?.nativeElement.focus(), { injector: this.injector });
  }
  cancelEdit(): void {
    const profile = this.profile();
    if (profile) this.setDraft(profile);
    this.editing.set(false);
    this.editingAddress.set(null);
    this.showingAddressForm.set(false);
    this.notice.set('');
  }

  editAddress(address: AddressResponseDto): void {
    this.editingAddress.set(address);
    this.showingAddressForm.set(true);
  }

  newAddress(): void {
    this.editingAddress.set(null);
    this.showingAddressForm.set(true);
  }

  addressSaved(address: AddressResponseDto): void {
    this.profile.update((profile) =>
      profile
        ? {
            ...profile,
            addresses: [...profile.addresses.filter((item) => item.id !== address.id), address],
          }
        : profile,
    );
    this.editingAddress.set(null);
    this.showingAddressForm.set(false);
    this.notice.set('Endereço salvo com sucesso.');
  }

  save(event: Event): void {
    event.preventDefault();
    const token = this.session.token();
    if (!token || this.details().invalid() || this.saving() || this.deleting()) return;
    const value = this.draft();
    this.saving.set(true);
    this.error.set(null);
    this.notice.set('');
    this.api
      .updateProfile(
        {
          ...value,
          name: value.name.trim(),
          email: value.email.trim(),
          description: value.description.trim(),
          cnpj: value.cnpj.trim(),
        },
        token,
      )
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (profile) => {
          this.profile.set(profile);
          this.setDraft(profile);
          this.editing.set(false);
          this.notice.set('Dados atualizados com sucesso.');
        },
        error: (error) =>
          this.error.set(this.messageFor(error, 'Não foi possível atualizar os dados da empresa.')),
      });
  }

  confirmDelete(): void {
    if (this.deleting() || this.saving()) return;
    if (!window.confirm('Excluir a conta da empresa? Esta ação não pode ser desfeita.')) return;
    const token = this.session.token();
    if (!token) return;
    this.deleting.set(true);
    this.error.set(null);
    this.api
      .deleteProfile(token)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.deleting.set(false)),
      )
      .subscribe({
        next: () => {
          this.session.clearSession();
          void this.router.navigateByUrl('/login');
        },
        error: (error) =>
          this.error.set(this.messageFor(error, 'Não foi possível excluir a conta.')),
      });
  }

  private messageFor(error: unknown, fallback: string): string {
    return error instanceof HttpErrorResponse && error.status === 0
      ? 'Não foi possível conectar ao servidor.'
      : fallback;
  }
}
