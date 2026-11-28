import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { vi } from 'vitest';
import { AuthSession } from '../../../../core/auth/auth-session';
import { AuthApi } from '../../data-access/auth-api';
import { LoginResponse } from '../../models/login-response';
import { Login } from './login';

describe('Login', () => {
  let component: Login;
  let fixture: ComponentFixture<Login>;

  let response: Subject<LoginResponse>;
  let page: HTMLElement;
  let submitButton: HTMLButtonElement;
  const login = vi.fn<AuthApi['login']>();
  const setToken = vi.fn<AuthSession['setToken']>();
  const makeToken = (role = 'ROLE_COMPANY') => `header.${btoa(JSON.stringify({ sub: 'company-1', role }))}.signature`;
  const credentials = { email: 'candidato@example.com', password: 'senha-teste' };

  beforeEach(async () => {
    response = new Subject<LoginResponse>();
    login.mockReset().mockReturnValue(response);
    setToken.mockReset();
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideRouter([]),
        { provide: AuthApi, useValue: { login } },
        { provide: AuthSession, useValue: { setToken } },
      ],
    }).compileComponents();

    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;
    await fixture.whenStable();
    page = fixture.nativeElement as HTMLElement;
    submitButton = page.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it.each([
    ['', true],
    ['12345', true],
    ['123456', false],
    ['a'.repeat(50), false],
    ['a'.repeat(51), true],
  ] as const)('updates the submit button for password %s', async (password, disabled) => {
    const emailInput = page.querySelector<HTMLInputElement>('#email')!;
    const passwordInput = page.querySelector<HTMLInputElement>('#password')!;

    emailInput.value = 'candidato@example.com';
    emailInput.dispatchEvent(new Event('input'));
    passwordInput.value = password;
    passwordInput.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    expect(submitButton.disabled).toBe(disabled);
  });

  function submitForm(): void {
    page.querySelector('form')!.dispatchEvent(
      new Event('submit', {
        bubbles: true,
        cancelable: true,
      }),
    );
  }

  it('exibe a validação de campos obrigatórios após uma tentativa de envio', async () => {
    expect(submitButton.disabled).toBe(true);
    expect(page.textContent).not.toContain('Informe seu e-mail.');

    submitForm();
    await fixture.whenStable();

    expect(page.textContent).toContain('Informe seu e-mail.');
    expect(page.textContent).toContain('Informe sua senha.');
    expect(login).not.toHaveBeenCalled();
  });

  it('rejeita e-mail malformado mesmo com senha válida', async () => {
    component.form.setValue({ ...credentials, email: 'email-invalido' });
    submitForm();
    await fixture.whenStable();

    expect(submitButton.disabled).toBe(true);
    expect(page.textContent).toContain('Informe um e-mail válido.');
    expect(login).not.toHaveBeenCalled();
  });

  it('envia as credenciais uma vez, registra a sessão e limpa a senha após o sucesso', async () => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    try {
      component.form.setValue(credentials);
      submitForm();
      await fixture.whenStable();

      expect(login).toHaveBeenCalledExactlyOnceWith(credentials);
      expect(submitButton.disabled).toBe(true);
      expect(submitButton.textContent).toContain('Entrando...');
      submitForm();
      expect(login).toHaveBeenCalledTimes(1);

      response.next({ token: makeToken() });
      response.complete();
      await fixture.whenStable();

      expect(setToken).toHaveBeenCalledExactlyOnceWith(makeToken());
      expect(TestBed.inject(Router).navigate).toHaveBeenCalledExactlyOnceWith(['/companies', 'company-1', 'candidates']);
      expect(component.form.controls.password.value).toBe('');
      expect(submitButton.textContent).toContain('Entrar');
      expect(submitButton.disabled).toBe(true);
      expect(page.querySelector('[role="alert"]')).toBeNull();
    } finally {
      alert.mockRestore();
    }
  });

  it.each(['', 'invalid-token', 'header.e30.signature'])('exibe erro para token inválido %s', async (token) => {
    component.form.setValue(credentials);
    submitForm();

    response.next({ token });
    response.complete();
    await fixture.whenStable();

    expect(page.querySelector('[role="alert"]')?.textContent).toContain(
      'Resposta de autenticação inválida.',
    );
    expect(setToken).not.toHaveBeenCalled();
    expect(submitButton.disabled).toBe(false);
  });

  it('redireciona candidatos para as vagas disponíveis', async () => {
    component.form.setValue(credentials);
    submitForm();
    response.next({ token: makeToken('ROLE_CANDIDATE') });
    response.complete();
    await fixture.whenStable();
    expect(setToken).toHaveBeenCalledWith(makeToken('ROLE_CANDIDATE'));
    expect(TestBed.inject(Router).navigate).not.toHaveBeenCalled();
    expect(TestBed.inject(Router).navigateByUrl).toHaveBeenCalledWith('/candidates/jobs');
  });

  it.each([
    [0, 'Não foi possível conectar ao servidor.'],
    [404, 'E-mail ou senha inválidos.'],
    [500, 'Não foi possível entrar. Tente novamente.'],
  ])('exibe a mensagem para o erro HTTP %i e permite nova tentativa', async (status, message) => {
    component.form.setValue(credentials);
    submitForm();
    response.error(new HttpErrorResponse({ status }));
    await fixture.whenStable();

    expect(page.querySelector('[role="alert"]')?.textContent).toContain(message);
    expect(setToken).not.toHaveBeenCalled();
    expect(submitButton.disabled).toBe(false);

    login.mockReturnValue(new Subject<LoginResponse>());
    submitForm();
    await fixture.whenStable();

    expect(login).toHaveBeenCalledTimes(2);
    expect(page.querySelector('[role="alert"]')).toBeNull();
    expect(submitButton.disabled).toBe(true);
  });

  it('oferece um link para o cadastro de candidato', () => {
    const signupLink = page.querySelector<HTMLAnchorElement>('.signup a');
    expect(signupLink?.textContent?.trim()).toBe('Sou candidato');
    expect(signupLink?.getAttribute('href')).toBe('/candidates/registration');
  });

  it('oferece um link para o cadastro de empresa', () => {
    const link = page.querySelector<HTMLAnchorElement>('a[href="/companies/registration"]');
    expect(link?.textContent?.trim()).toBe('Sou empresa');
  });
});
