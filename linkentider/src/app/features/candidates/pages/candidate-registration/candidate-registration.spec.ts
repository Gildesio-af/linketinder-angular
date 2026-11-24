import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { environment } from '../../../../../environments/environment';
import { CandidateRegistration } from './candidate-registration';

describe('CandidateRegistration', () => {
  let fixture: ComponentFixture<CandidateRegistration>;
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
  });

  afterEach(() => http.verify());

  function fill(id: string, value: string): void {
    const input: HTMLInputElement = fixture.nativeElement.querySelector('#' + id);
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
  }

  function submit(): void {
    fixture.nativeElement
      .querySelector('form')
      .dispatchEvent(new Event('submit', { cancelable: true }));
    fixture.detectChanges();
  }

  it('blocks invalid passwords and sends the DTO only when the passwords match', () => {
    fill('name', 'Ana');
    fill('last-name', 'Silva');
    fill('cpf', '12345678901');
    fill('birth-date', '2001-02-03');
    fill('email', 'ana@example.com');
    fill('password', 'short');
    fill('confirm-password', 'short');
    submit();
    http.expectNone(endpoint);
    expect(fixture.nativeElement.textContent).toContain(
      'A senha deve ter entre 6 e 50 caracteres.',
    );

    fill('password', 'senha123');
    submit();
    http.expectNone(endpoint);
    expect(fixture.nativeElement.textContent).toContain('As senhas devem ser iguais.');

    fill('confirm-password', 'senha123');
    submit();
    const request = http.expectOne({ method: 'POST', url: endpoint });
    expect(request.request.body).toEqual({
      user: { name: 'Ana', email: 'ana@example.com', password: 'senha123', description: '' },
      candidate: { cpf: '12345678901', lastName: 'Silva', birthDate: '2001-02-03' },
    });
    expect(fixture.nativeElement.querySelector('button').disabled).toBe(true);

    request.flush(null, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain(
      'Não foi possível concluir',
    );
    expect(navigate).not.toHaveBeenCalled();

    submit();
    http.expectOne(endpoint).flush(null, { status: 201, statusText: 'Created' });
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });
});
