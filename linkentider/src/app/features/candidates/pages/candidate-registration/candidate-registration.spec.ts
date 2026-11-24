import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { environment } from '../../../../../environments/environment';
import { CandidateRegistration } from './candidate-registration';

describe('CandidateRegistration', () => {
  let fixture: ComponentFixture<CandidateRegistration>;
  let page: HTMLElement;
  let http: HttpTestingController;
  const navigate = vi.fn();
  const endpoint = `${environment.apiUrl}/core/candidates`;

  beforeEach(() => {
    navigate.mockReset().mockResolvedValue(true);
    TestBed.configureTestingModule({
      imports: [CandidateRegistration],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Router, useValue: { navigate } },
      ],
    });
    fixture = TestBed.createComponent(CandidateRegistration);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    page = fixture.nativeElement;
  });

  afterEach(() => http.verify());

  function fill(id: string, value: string): void {
    const input = page.querySelector<HTMLInputElement | HTMLTextAreaElement>('#' + id)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
  }

  function submit(): void {
    page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    fixture.detectChanges();
  }

  const validFields = {
    name: 'Ana',
    'last-name': 'Silva',
    cpf: '01234567890',
    'birth-date': '2001-02-03',
    email: 'ana@example.com',
    password: 'senha123',
    'confirm-password': 'senha123',
  };

  function fillValidForm(): void {
    for (const [id, value] of Object.entries(validFields)) fill(id, value);
    fixture.detectChanges();
  }

  function submitButton(): HTMLButtonElement {
    return page.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  }

  it('começa com o envio desabilitado e sem mensagens de validação', () => {
    expect(submitButton().disabled).toBe(true);
    expect(page.querySelector('.field-error')).toBeNull();
    submit();
    http.expectNone(endpoint);
  });

  it.each([
    ['name', 'Informe seu nome.'],
    ['last-name', 'Informe seu sobrenome.'],
    ['cpf', 'Informe seu CPF.'],
    ['birth-date', 'Informe sua data de nascimento.'],
    ['email', 'Informe seu e-mail.'],
    ['password', 'Informe sua senha.'],
    ['confirm-password', 'Confirme sua senha.'],
  ])('impede o envio quando o campo %s está vazio', (id, message) => {
    fillValidForm();
    fill(id, '');
    submit();

    const input = page.querySelector('#' + id);
    expect(input?.getAttribute('aria-invalid')).toBe('true');
    expect(input?.getAttribute('aria-describedby')).toBe(id + '-error');
    expect(page.querySelector('#' + id + '-error')?.textContent).toBe(message);
    expect(submitButton().disabled).toBe(true);
    http.expectNone(endpoint);
  });

  it('impede o envio com e-mail inválido', () => {
    fillValidForm();
    fill('email', 'ana');
    submit();

    expect(page.querySelector('#email-error')?.textContent).toBe('Informe um e-mail válido.');
    http.expectNone(endpoint);
  });

  it.each([
    [5, false],
    [6, true],
    [50, true],
    [51, false],
  ])('valida a senha de %i caracteres', (length, valid) => {
    fillValidForm();
    const password = 'a'.repeat(length);
    fill('password', password);
    fill('confirm-password', password);
    fixture.detectChanges();

    const error = page.querySelector('#password-error');
    expect(submitButton().disabled).toBe(!valid);
    if (valid) {
      expect(error).toBeNull();
    } else {
      expect(error?.textContent).toBe('A senha deve ter entre 6 e 50 caracteres.');
      submit();
      http.expectNone(endpoint);
    }
  });

  it('revalida a confirmação quando a senha é alterada', () => {
    fillValidForm();
    fill('password', 'outrasenha');
    submit();

    expect(page.querySelector('#confirm-password-error')?.textContent).toBe(
      'As senhas devem ser iguais.',
    );
    expect(submitButton().disabled).toBe(true);
    http.expectNone(endpoint);

    fill('confirm-password', 'outrasenha');
    fixture.detectChanges();
    expect(page.querySelector('#confirm-password-error')).toBeNull();
    expect(submitButton().disabled).toBe(false);
  });

  it('atualiza o estado da dica de data quando o campo é preenchido ou limpo', () => {
    const input = page.querySelector<HTMLInputElement>('#birth-date')!;
    const wrapper = input.closest('.date-field')!;
    expect(input.type).toBe('date');
    expect(wrapper.querySelector('.date-placeholder')?.textContent).toBe('Selecione a data');
    expect(wrapper.classList.contains('date-field-empty')).toBe(true);

    fill('birth-date', validFields['birth-date']);
    fixture.detectChanges();
    expect(wrapper.classList.contains('date-field-empty')).toBe(false);

    fill('birth-date', '');
    fixture.detectChanges();
    expect(wrapper.classList.contains('date-field-empty')).toBe(true);
  });

  it.each(['', 'Estudo Angular'])(
    'envia o DTO e volta ao login com descrição %j',
    (description) => {
      fillValidForm();
      fill('description', description);
      submit();
      submit();

      const request = http.expectOne({ method: 'POST', url: endpoint });
      expect(request.request.body).toEqual({
        user: { name: 'Ana', email: 'ana@example.com', password: 'senha123', description },
        candidate: { cpf: '01234567890', lastName: 'Silva', birthDate: '2001-02-03' },
      });
      expect(submitButton().disabled).toBe(true);
      expect(submitButton().textContent?.trim()).toBe('Cadastrando…');
      expect(navigate).not.toHaveBeenCalled();

      request.flush(null, { status: 201, statusText: 'Created' });
      fixture.detectChanges();
      expect(navigate).toHaveBeenCalledExactlyOnceWith(['/login']);
      expect(page.querySelector<HTMLInputElement>('#password')?.value).toBe('');
      expect(page.querySelector<HTMLInputElement>('#confirm-password')?.value).toBe('');
    },
  );

  it('exibe o erro HTTP e permite reenviar sem perder os dados', () => {
    fillValidForm();
    submit();
    const request = http.expectOne(endpoint);
    request.flush(null, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();

    expect(page.querySelector('[role="alert"]')?.textContent).toContain(
      'Não foi possível concluir',
    );
    expect(submitButton().disabled).toBe(false);
    expect(navigate).not.toHaveBeenCalled();

    submit();
    const retry = http.expectOne(endpoint);
    expect(retry.request.body).toEqual(request.request.body);
    expect(page.querySelector('[role="alert"]')).toBeNull();
    retry.flush(null, { status: 201, statusText: 'Created' });
    expect(navigate).toHaveBeenCalledExactlyOnceWith(['/login']);
  });

  it('exibe uma mensagem específica quando há falha de conexão', () => {
    fillValidForm();
    submit();
    http.expectOne(endpoint).error(new ProgressEvent('error'));
    fixture.detectChanges();

    expect(page.querySelector('[role="alert"]')?.textContent).toBe(
      'Não foi possível conectar ao servidor.',
    );
    expect(submitButton().disabled).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });
});
