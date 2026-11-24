import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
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
    })
      .compileComponents();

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
    page.querySelector('form')!.dispatchEvent(new Event('submit', {
      bubbles: true,
      cancelable: true,
    }));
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

      response.next({ token: 'token-de-teste' });
      response.complete();
      await fixture.whenStable();

      expect(setToken).toHaveBeenCalledExactlyOnceWith('token-de-teste');
      expect(component.form.controls.password.value).toBe('');
      expect(submitButton.textContent).toContain('Entrar');
      expect(submitButton.disabled).toBe(true);
      expect(page.querySelector('[role="alert"]')).toBeNull();
    } finally {
      alert.mockRestore();
    }
  });

  it('exibe erro quando a resposta retorna um token vazio', async () => {
    component.form.setValue(credentials);
    submitForm();

    response.next({ token: '' });
    response.complete();
    await fixture.whenStable();

    expect(page.querySelector('[role="alert"]')?.textContent)
      .toContain('Resposta de autenticação inválida.');
    expect(setToken).not.toHaveBeenCalled();
    expect(submitButton.disabled).toBe(false);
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

  it.each([
    ['Sou candidato', 'O cadastro de candidato ainda está indisponível.'],
    ['Sou empresa', 'O cadastro de empresa ainda está indisponível.'],
  ])('exibe o aviso ao selecionar %s', async (label, message) => {
    const signupButtons = [...page.querySelectorAll<HTMLButtonElement>('.signup button')];
    expect(signupButtons.map(button => button.textContent?.trim()))
      .toEqual(['Sou candidato', 'Sou empresa']);

    signupButtons.find(button => button.textContent?.trim() === label)!.click();
    await fixture.whenStable();

    expect(page.querySelector('[role="status"]')?.textContent).toContain(message);
    expect(login).not.toHaveBeenCalled();
  });
});
