import { NgOptimizedImage } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthApi } from '../../data-access/auth-api';
import { AuthSession } from '../../../../core/auth/auth-session';

@Component({
  imports: [ReactiveFormsModule, NgOptimizedImage],
  selector: 'app-login',
  styleUrl: './login.css',
  templateUrl: './login.html',
})
export class Login {
  private readonly fb = inject(FormBuilder);
  private readonly authApi = inject(AuthApi);
  private readonly session = inject(AuthSession);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly signupMessage = signal('');

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(50)]],
  });

  submit(): void {
    if (this.loading()) return;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.errorMessage.set('');
    this.loading.set(true);

    this.authApi.login(this.form.getRawValue())
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ token }) => {
          if (!token) {
            this.errorMessage.set('Resposta de autenticação inválida.');
            return;
          }

          this.session.setToken(token);
          this.form.controls.password.reset();
          alert('Login realizado com sucesso! token:' + token);
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage.set(
            error.status === 0
              ? 'Não foi possível conectar ao servidor.'
              : error.status === 404
                ? 'E-mail ou senha inválidos.'
                : 'Não foi possível entrar. Tente novamente.'
          );
        },
      });
  }
}
