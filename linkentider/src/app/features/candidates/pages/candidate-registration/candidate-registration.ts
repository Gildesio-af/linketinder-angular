import { NgOptimizedImage } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FieldState,
  FormField,
  email,
  form,
  maxLength,
  minLength,
  required,
  validate,
} from '@angular/forms/signals';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { CandidatesApi } from '../../data-access/candidates-api';
import { CandidateRegistrationRequest } from '../../models/candidate-registration-request';

@Component({
  imports: [FormField, NgOptimizedImage],
  selector: 'app-candidate-registration',
  styleUrl: './candidate-registration.css',
  templateUrl: './candidate-registration.html',
})
export class CandidateRegistration {
  private readonly api = inject(CandidatesApi);
  private readonly router = inject(Router);
  private readonly untilDestroyed = takeUntilDestroyed<void>();
  private readonly model = signal<CandidateRegistrationRequest & { confirmPassword: string }>({
    user: { name: '', email: '', password: '', description: '' },
    candidate: { cpf: '', lastName: '', birthDate: '' },
    confirmPassword: '',
  });

  protected readonly loading = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly registration = form(this.model, ({ user, candidate, confirmPassword }) => {
    required(user.name, { message: 'Informe seu nome.' });
    required(candidate.lastName, { message: 'Informe seu sobrenome.' });
    required(candidate.birthDate, { message: 'Informe sua data de nascimento.' });
    required(candidate.cpf, { message: 'Informe seu CPF.' });
    required(user.email, { message: 'Informe seu e-mail.' });
    email(user.email, { message: 'Informe um e-mail válido.' });
    required(user.password, { message: 'Informe sua senha.' });
    const passwordLength = { message: 'A senha deve ter entre 6 e 50 caracteres.' };
    minLength(user.password, 6, passwordLength);
    maxLength(user.password, 50, passwordLength);
    required(confirmPassword, { message: 'Confirme sua senha.' });
    validate(confirmPassword, ({ value, valueOf }) =>
      value() && value() !== valueOf(user.password)
        ? { kind: 'passwordMismatch', message: 'As senhas devem ser iguais.' }
        : null,
    );
  });

  protected fieldError(field: FieldState<string>): string | undefined {
    return field.touched() ? field.errors()[0]?.message : undefined;
  }

  protected register(event: SubmitEvent): void {
    event.preventDefault();
    if (this.loading() || this.registration().invalid()) return;

    const { user, candidate } = this.model();
    this.errorMessage.set('');
    this.loading.set(true);

    this.api
      .register({ user, candidate })
      .pipe(
        this.untilDestroyed,
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: () => {
          this.registration.user.password().value.set('');
          this.registration.confirmPassword().value.set('');
          void this.router.navigate(['/login']);
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage.set(
            error.status === 0
              ? 'Não foi possível conectar ao servidor.'
              : 'Não foi possível concluir o cadastro. Confira seus dados e tente novamente.',
          );
        },
      });
  }
}
